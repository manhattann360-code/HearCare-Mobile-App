import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { Region, User } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { TopBar } from '@/components/TopBar';
import { Input } from '@/components/Input';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function ProfileSetupScreen() {
  const router = useRouter();
  const { redirectTo } = useLocalSearchParams<{ redirectTo?: string }>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const setUser = useAuthStore((s) => s.setUser);
  const language = useAuthStore((s) => s.language);

  const regions = useQuery({
    queryKey: ['regions'],
    queryFn: () => api.get<Region[]>('/regions'),
  });

  const [name, setName] = useState('');
  const [regionId, setRegionId] = useState<string | null>(null);
  const [reminders, setReminders] = useState(true);
  const [saving, setSaving] = useState(false);

  const done = () => {
    if (redirectTo) router.replace(redirectTo as any);
    else router.replace('/(tabs)');
  };

  const onFinish = async () => {
    setSaving(true);
    try {
      const updated = await api.patch<User>('/me', {
        name: name.trim(),
        regionId: regionId || regions.data?.[0]?.id || null,
        language,
        remindersEnabled: reminders,
      });
      setUser(updated);
    } catch {
      /* proceed even if optional fields fail */
    } finally {
      setSaving(false);
      done();
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar hideBack />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 4 }}>
          <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
            {t('auth.profileSetupAlmost')}
          </Text>
          <Text style={[TYPOGRAPHY.headlineLg, { color: colors.onBackground }]}>
            {t('auth.profileSetupTitle')}
          </Text>
        </View>

        <Input
          label={t('auth.fullName')}
          placeholder={t('auth.fullNamePlaceholder')}
          value={name}
          onChangeText={setName}
        />

        <View style={{ gap: 8 }}>
          <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>{t('auth.region')}</Text>
          <View style={styles.regionWrap}>
            {regions.data?.map((r) => {
              const active = (regionId ?? regions.data?.[0]?.id) === r.id;
              return (
                <Pressable
                  key={r.id}
                  onPress={() => setRegionId(r.id)}
                  style={[styles.regionChip, active && styles.regionChipActive]}
                >
                  <Text
                    style={[
                      TYPOGRAPHY.labelMd,
                      { color: active ? colors.onPrimary : colors.onSurface },
                    ]}
                  >
                    {r.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Card style={styles.toggleRow}>
          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface, flex: 1 }]}>
            {t('auth.remindersToggle')}
          </Text>
          <Switch
            value={reminders}
            onValueChange={setReminders}
            trackColor={{ false: colors.outline, true: colors.primary }}
            thumbColor={colors.onPrimary}
          />
        </Card>

        <View style={{ gap: 10 }}>
          <Button label={t('auth.finish')} loading={saving} onPress={onFinish} />
          <Button label={t('common.skip')} variant="ghost" onPress={done} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      padding: SPACING.page,
      gap: 20,
    },
    regionWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    regionChip: {
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: RADIUS.full,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
    },
    regionChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    toggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
  });
