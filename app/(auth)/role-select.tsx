import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '@/api/client';
import type { User, UserRole } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { AppIcon } from '@/components/AppIcon';
import { Button } from '@/components/Button';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function RoleSelectScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const setNeedsRoleSelection = useAuthStore((s) => s.setNeedsRoleSelection);
  const logout = useAuthStore((s) => s.logout);

  const [selected, setSelected] = useState<UserRole>('client');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const onConfirm = async () => {
    setError('');
    setBusy(true);
    try {
      const updated = await api.post<User>('/auth/role', { role: selected });
      setUser(updated);
      setNeedsRoleSelection(false);
      if (updated.role === 'specialist') {
        if (!updated.phoneVerified) {
          router.replace({
            pathname: '/(auth)/verify-phone',
            params: { mode: 'specialist' },
          });
        } else {
          router.replace('/specialist/register');
        }
      } else {
        router.replace('/(tabs)');
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('common.errorBody'));
    } finally {
      setBusy(false);
    }
  };

  const options: { role: UserRole; icon: string; title: string; desc: string }[] = [
    {
      role: 'client',
      icon: 'hearing',
      title: t('auth.roleClientTitle'),
      desc: t('auth.roleClientDesc'),
    },
    {
      role: 'specialist',
      icon: 'medical_services',
      title: t('auth.roleSpecialistTitle'),
      desc: t('auth.roleSpecialistDesc'),
    },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          {!!user?.email && (
            <View style={styles.accountPill}>
              <AppIcon name="account_circle" size={16} color={colors.primary} />
              <Text style={[TYPOGRAPHY.labelSm, { color: colors.onPrimaryContainer }]} numberOfLines={1}>
                {user.email}
              </Text>
            </View>
          )}
          <Text style={[TYPOGRAPHY.headlineLg, { color: colors.onBackground }]}>
            {t('auth.roleSelectTitle')}
          </Text>
          <Text style={[TYPOGRAPHY.bodyLg, { color: colors.onSurfaceVariant }]}>
            {t('auth.roleSelectSubtitle')}
          </Text>
        </View>

        <View style={{ gap: 12 }}>
          {options.map((opt) => {
            const active = selected === opt.role;
            return (
              <Pressable
                key={opt.role}
                onPress={() => setSelected(opt.role)}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                style={[styles.roleCard, active && styles.roleCardActive]}
              >
                <View style={[styles.iconBox, active && { backgroundColor: colors.primary }]}>
                  <AppIcon
                    name={opt.icon}
                    size={24}
                    color={active ? colors.onPrimary : colors.primary}
                  />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                    {opt.title}
                  </Text>
                  <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, fontSize: 14 }]}>
                    {opt.desc}
                  </Text>
                </View>
                <View style={[styles.radio, active && styles.radioActive]}>
                  {active && <AppIcon name="check" size={16} color={colors.onPrimary} />}
                </View>
              </Pressable>
            );
          })}
        </View>

        {!!error && (
          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.error }]}>{error}</Text>
        )}

        <View style={{ marginTop: 'auto', gap: 12, paddingTop: SPACING.md }}>
          <Button label={t('common.continue')} loading={busy} onPress={() => void onConfirm()} />
          <Button
            label={t('auth.switchAccount')}
            variant="ghost"
            onPress={async () => {
              await logout();
              router.replace('/(auth)/login');
            }}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      flexGrow: 1,
      padding: SPACING.page,
      gap: SPACING.lg,
    },
    header: {
      gap: 8,
      paddingTop: SPACING.md,
    },
    accountPill: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: RADIUS.full,
      backgroundColor: colors.primaryContainer,
      marginBottom: 4,
    },
    roleCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 14,
      padding: SPACING.md,
      borderRadius: RADIUS.default,
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.outline,
    },
    roleCardActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryContainer,
    },
    iconBox: {
      width: 48,
      height: 48,
      borderRadius: RADIUS.md,
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radio: {
      width: 26,
      height: 26,
      borderRadius: 13,
      borderWidth: 2,
      borderColor: colors.outline,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 2,
    },
    radioActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
  });
