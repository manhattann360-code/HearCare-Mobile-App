import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { Service } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { useBookingStore } from '@/store/useBookingStore';
import { TopBar } from '@/components/TopBar';
import { Button } from '@/components/Button';
import { Card, Chip } from '@/components/Card';
import { AppIcon } from '@/components/AppIcon';
import { ErrorState, SkeletonList } from '@/components/StateViews';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function FindServiceScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const lang = useAuthStore((s) => s.language);
  const filters = useBookingStore((s) => s.filters);
  const setFilters = useBookingStore((s) => s.setFilters);
  const [selectedId, setSelectedId] = useState(filters.serviceId ?? '');
  const [selectedName, setSelectedName] = useState(filters.serviceName ?? '');

  const services = useQuery({
    queryKey: ['services', lang],
    queryFn: () => api.get<Service[]>('/services'),
  });

  const activeId = selectedId || services.data?.[0]?.id || '';
  const activeName = selectedName || services.data?.find((s) => s.id === activeId)?.name || '';

  const onShow = () => {
    setFilters({ serviceId: activeId, serviceName: activeName });
    router.replace('/(tabs)/doctors');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('find.serviceTitle')} step={2} totalSteps={3} />
      <ScrollView contentContainerStyle={styles.body}>
        {!!filters.regionName && (
          <View style={{ flexDirection: 'row' }}>
            <Chip
              label={`${filters.regionName} · ${t('find.change')}`}
              icon="location_on"
              onPress={() => router.back()}
            />
          </View>
        )}

        <Card soft style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <AppIcon name="tips_and_updates" size={22} color={colors.primary} />
          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onPrimaryContainer, flex: 1 }]}>
            {t('find.notSureTip')}
          </Text>
        </Card>

        {services.isLoading ? (
          <SkeletonList count={4} />
        ) : services.isError ? (
          <ErrorState onRetry={() => void services.refetch()} />
        ) : (
          <View style={{ gap: 10 }}>
            {services.data?.map((s) => {
              const selected = activeId === s.id;
              return (
                <Pressable
                  key={s.id}
                  onPress={() => {
                    setSelectedId(s.id);
                    setSelectedName(s.name);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  style={[styles.card, selected && styles.cardSelected]}
                >
                  <View style={styles.iconBox}>
                    <AppIcon name={s.icon || 'hearing'} size={24} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>{s.name}</Text>
                    <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                      {s.description}
                    </Text>
                  </View>
                  <View style={[styles.radio, selected && styles.radioSelected]}>
                    {selected && <AppIcon name="check" size={16} color={colors.onPrimary} />}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Button label={t('find.showAudiologists')} disabled={!activeId} onPress={onShow} />
      </View>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      padding: SPACING.page,
      gap: 16,
      paddingBottom: 24,
    },
    card: {
      minHeight: 78,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.outline,
      borderRadius: RADIUS.default,
      padding: SPACING.lg,
    },
    cardSelected: {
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
      width: 28,
      height: 28,
      borderRadius: 14,
      borderWidth: 2,
      borderColor: colors.outline,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioSelected: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    footer: {
      padding: SPACING.page,
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
    },
  });
