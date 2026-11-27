import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { Region } from '@/api/types';
import { useBookingStore } from '@/store/useBookingStore';
import { TopBar } from '@/components/TopBar';
import { Input } from '@/components/Input';
import { Button } from '@/components/Button';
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

export default function FindLocationScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const filters = useBookingStore((s) => s.filters);
  const setFilters = useBookingStore((s) => s.setFilters);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(filters.regionId ?? '');
  const [selectedName, setSelectedName] = useState(filters.regionName ?? '');

  const regions = useQuery({
    queryKey: ['regions'],
    queryFn: () => api.get<Region[]>('/regions'),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (regions.data ?? []).filter((r) => !q || r.name.toLowerCase().includes(q));
  }, [regions.data, search]);

  const activeId = selectedId || regions.data?.[0]?.id || '';
  const activeName = selectedName || regions.data?.find((r) => r.id === activeId)?.name || '';

  const onContinue = () => {
    setFilters({ regionId: activeId, regionName: activeName });
    router.push('/find/service');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('find.locationTitle')} step={1} totalSteps={3} />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Input
          leftIcon="search"
          placeholder={t('find.searchRegion')}
          value={search}
          onChangeText={setSearch}
        />

        {regions.isLoading ? (
          <SkeletonList count={4} />
        ) : regions.isError ? (
          <ErrorState onRetry={() => void regions.refetch()} />
        ) : (
          <View style={{ gap: 10 }}>
            {filtered.map((r) => {
              const selected = activeId === r.id;
              return (
                <Pressable
                  key={r.id}
                  onPress={() => {
                    setSelectedId(r.id);
                    setSelectedName(r.name);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  style={[styles.row, selected && styles.rowSelected]}
                >
                  <AppIcon
                    name="location_on"
                    size={22}
                    color={selected ? colors.primary : colors.onSurfaceVariant}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>{r.name}</Text>
                    <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                      {t('find.audiologistCount', { count: r.audiologistCount })}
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
        <Button label={t('common.continue')} disabled={!activeId} onPress={onContinue} />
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
    row: {
      minHeight: 70,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.outline,
      borderRadius: RADIUS.default,
      paddingHorizontal: SPACING.lg,
      paddingVertical: 12,
    },
    rowSelected: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryContainer,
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
