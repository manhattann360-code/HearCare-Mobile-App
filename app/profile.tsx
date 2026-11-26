import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { AppConfig, Lang, User } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { openPhone } from '@/utils/time';
import { TopBar } from '@/components/TopBar';
import { Avatar } from '@/components/StateViews';
import { AppIcon } from '@/components/AppIcon';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Input } from '@/components/Input';
import { BottomSheet } from '@/components/BottomSheet';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '@/theme/tokens';

export default function ProfileSettingsScreen() {
  const router = useRouter();
  const { t } = useTranslation();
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

  const toggleReminders = async (v: boolean) => {
    if (!user) return;
    const updated = await api.patch<User>('/me', { remindersEnabled: v });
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
          router.replace('/(tabs)');
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }}>
      <TopBar title={t('profile.title')} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {user ? (
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Avatar initials={user.initials || 'HC'} size={64} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[TYPOGRAPHY.titleMd, { color: COLORS.onSurface }]}>
                {user.name || 'HearCare User'}
              </Text>
              <Text style={[TYPOGRAPHY.bodyMd, { color: COLORS.onSurfaceVariant }]}>
                {user.phone}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                setNameInput(user.name);
                setEditOpen(true);
              }}
            >
              <Text style={[TYPOGRAPHY.labelMd, { color: COLORS.primary }]}>{t('common.edit')}</Text>
            </Pressable>
          </Card>
        ) : (
          <Card soft style={{ gap: 12 }}>
            <Text style={[TYPOGRAPHY.titleMd, { color: COLORS.onSurface }]}>
              {t('profile.guestTitle')}
            </Text>
            <Button
              label={t('auth.signInPhone')}
              onPress={() => router.push({ pathname: '/(auth)/phone', params: { redirectTo: '/profile' } })}
            />
          </Card>
        )}

        {/* Language */}
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <AppIcon name="language" size={22} color={COLORS.primary} />
            <Text style={[TYPOGRAPHY.titleMd, { color: COLORS.onSurface }]}>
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
                      { color: active ? COLORS.onPrimary : COLORS.onSurface },
                    ]}
                  >
                    {code === 'en' ? 'English' : 'Kiswahili'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        {user && (
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <AppIcon name="notifications_active" size={22} color={COLORS.primary} />
            <Text style={[TYPOGRAPHY.titleMd, { color: COLORS.onSurface, flex: 1 }]}>
              {t('profile.reminders')}
            </Text>
            <Switch
              value={user.remindersEnabled}
              onValueChange={(v) => void toggleReminders(v)}
              trackColor={{ false: COLORS.outline, true: COLORS.primary }}
              thumbColor={COLORS.onPrimary}
            />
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
              <AppIcon name={row.icon} size={22} color={COLORS.primary} />
              <Text style={[TYPOGRAPHY.bodyLg, { color: COLORS.onSurface, flex: 1 }]}>
                {row.label}
              </Text>
              <AppIcon name="chevron_right" size={22} color={COLORS.onSurfaceVariant} />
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
                router.replace('/(tabs)');
              }}
            />
            <Pressable
              onPress={confirmDelete}
              style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={[TYPOGRAPHY.labelMd, { color: COLORS.error }]}>
                {t('profile.deleteAccount')}
              </Text>
            </Pressable>
          </View>
        )}

        <Text style={[TYPOGRAPHY.labelSm, { color: COLORS.onSurfaceVariant, textAlign: 'center' }]}>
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
        <Text style={[TYPOGRAPHY.bodyLg, { color: COLORS.onSurface }]}>
          {infoSheet === 'about'
            ? 'HearCare Tanzania helps patients find verified audiologists, book hearing appointments, and read trustworthy ear-care guides in English and Kiswahili.'
            : infoSheet === 'privacy'
              ? 'We collect only your phone number, optional name, region and appointment details to book and remind you of visits. You may delete your account at any time.'
              : 'HearCare connects patients with licensed clinics and provides educational guides. Health articles are educational only and do not replace clinical diagnosis.'}
        </Text>
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
    borderColor: COLORS.outline,
    backgroundColor: COLORS.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langBtnActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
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
    borderTopColor: COLORS.outlineVariant,
  },
});
