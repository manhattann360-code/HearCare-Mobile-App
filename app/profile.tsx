import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { AppConfig, Lang, SpecialistMe, User } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { openPhone } from '@/utils/time';
import { TopBar } from '@/components/TopBar';
import { Avatar } from '@/components/StateViews';
import { AppIcon } from '@/components/AppIcon';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Input } from '@/components/Input';
import { BottomSheet } from '@/components/BottomSheet';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
  type ThemeMode,
} from '@/theme/tokens';

export default function ProfileSettingsScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors, mode, isDark, setMode } = useTheme();
  const styles = useThemedStyles(createStyles);

  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const language = useAuthStore((s) => s.language);
  const setLanguage = useAuthStore((s) => s.setLanguage);
  const setUser = useAuthStore((s) => s.setUser);
  const logout = useAuthStore((s) => s.logout);

  const [editOpen, setEditOpen] = useState(false);
  const [nameInput, setNameInput] = useState(user?.name ?? '');
  const [infoSheet, setInfoSheet] = useState<'about' | 'privacy' | 'terms' | null>(null);

  const cfg = useQuery({ queryKey: ['config'], queryFn: () => api.get<AppConfig>('/config') });
  const specialistMe = useQuery({
    queryKey: ['specialist-me', accessToken],
    queryFn: () => api.get<SpecialistMe>('/specialist/me'),
    enabled: !!accessToken,
  });
  const spState = specialistMe.data?.state ?? 'none';

  const toggleReminders = async (v: boolean) => {
    if (!user) return;
    const updated = await api.patch<User>('/me', { remindersEnabled: v });
    setUser(updated);
  };

  const toggleHearingAid = async (v: boolean) => {
    if (!user) return;
    const updated = await api.patch<User>('/me', { usesHearingAid: v });
    setUser(updated);
  };

  const saveName = async () => {
    const updated = await api.patch<User>('/me', { name: nameInput.trim() });
    setUser(updated);
    setEditOpen(false);
  };

  const confirmDelete = () => {
    Alert.alert(t('profile.deleteConfirmTitle'), t('profile.deleteConfirmBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('profile.deleteConfirmBtn'),
        style: 'destructive',
        onPress: async () => {
          await api.del('/me');
          await logout();
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  const themeOptions: { key: ThemeMode; label: string; icon: string }[] = [
    { key: 'light', label: t('profile.themeLight'), icon: 'light_mode' },
    { key: 'dark', label: t('profile.themeDark'), icon: 'dark_mode' },
    { key: 'system', label: t('profile.themeSystem'), icon: isDark ? 'dark_mode' : 'light_mode' },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('profile.title')} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {user ? (
          <Card style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <Avatar uri={user.photoUrl} initials={user.initials || 'HC'} size={64} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                  {user.name || t('profile.defaultUser')}
                </Text>
                {!!user.email && (
                  <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]} numberOfLines={1}>
                    {user.email}
                  </Text>
                )}
                {user.phoneVerified && user.phone ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                    <AppIcon name="verified" size={14} color={colors.success} />
                    <Text style={[TYPOGRAPHY.labelSm, { color: colors.success }]}>
                      {user.phone}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Pressable
                onPress={() => {
                  setNameInput(user.name);
                  setEditOpen(true);
                }}
              >
                <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>{t('common.edit')}</Text>
              </Pressable>
            </View>
            {!user.phoneVerified && (
              <Button
                label={t('auth.addVerifyPhone')}
                variant="secondary"
                icon="phone_android"
                onPress={() =>
                  router.push({
                    pathname: '/(auth)/verify-phone',
                    params: { mode: 'general', redirectTo: '/profile' },
                  })
                }
              />
            )}
          </Card>
        ) : (
          <Card soft style={{ gap: 12 }}>
            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
              {t('profile.guestTitle')}
            </Text>
            <Button
              label={t('auth.continueWithGoogle')}
              onPress={() => router.replace('/(auth)/login')}
            />
          </Card>
        )}

        {/* Language */}
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <AppIcon name="language" size={22} color={colors.primary} />
            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
              {t('profile.language')}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(['en', 'sw'] as Lang[]).map((code) => {
              const active = language === code;
              return (
                <Pressable
                  key={code}
                  onPress={() => void setLanguage(code)}
                  style={[styles.langBtn, active && styles.langBtnActive]}
                >
                  <Text
                    style={[
                      TYPOGRAPHY.labelMd,
                      { color: active ? colors.onPrimary : colors.onSurface },
                    ]}
                  >
                    {code === 'en' ? 'English' : 'Kiswahili'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        {/* Appearance (Day / Night / Auto) */}
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <AppIcon
              name={isDark ? 'dark_mode' : 'light_mode'}
              size={22}
              color={colors.primary}
            />
            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
              {t('profile.appearance')}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {themeOptions.map((opt) => {
              const active = mode === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => void setMode(opt.key)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  style={[styles.themeBtn, active && styles.langBtnActive]}
                >
                  <AppIcon
                    name={opt.icon}
                    size={18}
                    color={active ? colors.onPrimary : colors.onSurfaceVariant}
                  />
                  <Text
                    style={[
                      TYPOGRAPHY.labelMd,
                      { color: active ? colors.onPrimary : colors.onSurface },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        {user && (
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <AppIcon name="notifications_active" size={22} color={colors.primary} />
            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface, flex: 1 }]}>
              {t('profile.reminders')}
            </Text>
            <Switch
              value={user.remindersEnabled}
              onValueChange={(v) => void toggleReminders(v)}
              trackColor={{ false: colors.outline, true: colors.primary }}
              thumbColor={colors.onPrimary}
            />
          </Card>
        )}

        {user && (
          <Card style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <AppIcon name="hearing_aid" size={22} color={colors.primary} />
              <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface, flex: 1 }]}>
                {t('followUp.usesHearingAidToggle')}
              </Text>
              <Switch
                value={Boolean(user.usesHearingAid)}
                onValueChange={(v) => void toggleHearingAid(v)}
                trackColor={{ false: colors.outline, true: colors.primary }}
                thumbColor={colors.onPrimary}
              />
            </View>
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, fontSize: 13 }]}>
              {t('followUp.usesHearingAidHint')}
            </Text>
          </Card>
        )}

        {user?.role === 'specialist' && (
          <Card soft style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={styles.specialistIcon}>
                <AppIcon name="medical_services" size={22} color={colors.primary} />
              </View>
              <Pressable
                onPress={() =>
                  router.push(
                    spState === 'approved'
                      ? '/specialist/dashboard'
                      : spState === 'pending' || spState === 'rejected'
                        ? '/specialist/status'
                        : '/specialist/register',
                  )
                }
                accessibilityRole="button"
                style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 }}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                    {spState === 'approved'
                      ? t('specialistPortal.dashboardTitle')
                      : spState === 'pending' || spState === 'rejected'
                        ? t('specialistPortal.statusTitle')
                        : t('specialist.entryTitle')}
                  </Text>
                  <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                    {spState === 'approved'
                      ? t('specialistPortal.dashboardEntrySub')
                      : spState === 'pending'
                        ? t('specialistPortal.statusPendingTitle')
                        : spState === 'rejected'
                          ? t('specialistPortal.statusRejectedTitle')
                          : t('specialist.entrySub')}
                  </Text>
                </View>
                <AppIcon name="chevron_right" size={22} color={colors.primary} />
              </Pressable>
            </View>
          </Card>
        )}

        <Card style={{ paddingVertical: 4 }}>
          {[
            { icon: 'info', label: t('profile.about'), onPress: () => setInfoSheet('about') },
            { icon: 'lock', label: t('profile.privacy'), onPress: () => setInfoSheet('privacy') },
            { icon: 'menu_book', label: t('profile.terms'), onPress: () => setInfoSheet('terms') },
            {
              icon: 'help',
              label: t('profile.help'),
              onPress: () => cfg.data?.supportPhone && openPhone(cfg.data.supportPhone),
            },
          ].map((row, idx) => (
            <Pressable
              key={row.label}
              onPress={row.onPress}
              style={[styles.menuRow, idx > 0 && styles.divTop]}
            >
              <AppIcon name={row.icon} size={22} color={colors.primary} />
              <Text style={[TYPOGRAPHY.bodyLg, { color: colors.onSurface, flex: 1 }]}>
                {row.label}
              </Text>
              <AppIcon name="chevron_right" size={22} color={colors.onSurfaceVariant} />
            </Pressable>
          ))}
        </Card>

        {accessToken && (
          <View style={{ gap: 10 }}>
            <Button
              label={t('profile.logout')}
              variant="outline"
              icon="logout"
              onPress={async () => {
                await logout();
                router.replace('/(auth)/login');
              }}
            />
            <Pressable
              onPress={confirmDelete}
              style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.error }]}>
                {t('profile.deleteAccount')}
              </Text>
            </Pressable>
          </View>
        )}

        <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
          HearCare Tanzania · v1.0.0
        </Text>
      </ScrollView>

      <BottomSheet
        visible={editOpen}
        onClose={() => setEditOpen(false)}
        title={t('profile.personalDetails')}
      >
        <Input label={t('auth.fullName')} value={nameInput} onChangeText={setNameInput} />
        <Button label={t('common.save')} onPress={() => void saveName()} />
      </BottomSheet>

      <BottomSheet
        visible={!!infoSheet}
        onClose={() => setInfoSheet(null)}
        title={
          infoSheet === 'about'
            ? t('profile.about')
            : infoSheet === 'privacy'
              ? t('profile.privacy')
              : t('profile.terms')
        }
      >
        <Text style={[TYPOGRAPHY.bodyLg, { color: colors.onSurface }]}>
          {infoSheet === 'about'
            ? t('profile.aboutBody')
            : infoSheet === 'privacy'
              ? t('profile.privacyBody')
              : t('profile.termsBody')}
        </Text>
      </BottomSheet>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      padding: SPACING.page,
      gap: 16,
      paddingBottom: 36,
    },
    langBtn: {
      flex: 1,
      minHeight: 48,
      borderRadius: RADIUS.default,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.surfaceVariant,
      alignItems: 'center',
      justifyContent: 'center',
    },
    themeBtn: {
      flex: 1,
      minHeight: 48,
      borderRadius: RADIUS.default,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.surfaceVariant,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    langBtnActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    menuRow: {
      minHeight: 56,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 12,
    },
    divTop: {
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
    },
    specialistIcon: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.md,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
