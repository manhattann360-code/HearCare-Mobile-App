import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { AppConfig, AudiologistSummary, Service } from '@/api/types';
import { useSpecialistMode } from '@/hooks/useSpecialistMode';
import { useAuthStore } from '@/store/useAuthStore';
import { usePhoneGate } from '@/hooks/usePhoneGate';
import { useBookingStore, type FindFilters } from '@/store/useBookingStore';
import { openPhone } from '@/utils/time';
import { AppIcon } from '@/components/AppIcon';
import { Button } from '@/components/Button';
import { Card, Chip } from '@/components/Card';
import { Input } from '@/components/Input';
import { BottomSheet } from '@/components/BottomSheet';
import { AudiologistCard, ContactSheet } from '@/components/AudiologistCard';
import { EmptyState, ErrorState, SkeletonList } from '@/components/StateViews';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function DoctorsTabScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const lang = useAuthStore((s) => s.language);
  const user = useAuthStore((s) => s.user);
  const { navigateWithPhoneGate } = usePhoneGate();
  const { isSpecialist } = useSpecialistMode();

  useEffect(() => {
    if (isSpecialist) {
      router.replace('/(tabs)');
    }
  }, [isSpecialist, router]);
  const filters = useBookingStore((s) => s.filters);
  const setFilters = useBookingStore((s) => s.setFilters);
  const resetFilters = useBookingStore((s) => s.resetFilters);
  const startBooking = useBookingStore((s) => s.startBooking);

  const [filterOpen, setFilterOpen] = useState(false);
  const [draft, setDraft] = useState<FindFilters>(filters);
  const [contactTarget, setContactTarget] = useState<{ name: string; phone: string } | null>(null);

  const cfg = useQuery({ queryKey: ['config'], queryFn: () => api.get<AppConfig>('/config') });

  const servicesQuery = useQuery({
    queryKey: ['services', lang],
    queryFn: () => api.get<Service[]>('/services'),
    enabled: !!filters.serviceId && !isSpecialist,
  });

  const activeServiceLabel =
    (filters.serviceId && servicesQuery.data?.find((s) => s.id === filters.serviceId)?.name) ||
    filters.serviceName;

  const availabilityLabel = (val: NonNullable<FindFilters['availability']>) => {
    if (val === 'today') return t('find.today');
    if (val === 'tomorrow') return t('find.tomorrow');
    if (val === 'week') return t('find.thisWeek');
    return val;
  };

  const genderLabel = (val: NonNullable<FindFilters['gender']>) => {
    if (val === 'female') return t('find.female');
    if (val === 'male') return t('find.male');
    return val;
  };

  const insuranceLabel = (ins: string) => (ins === 'Cash' ? t('find.insuranceCash') : ins);

  const list = useQuery({
    queryKey: ['audiologists', filters, lang],
    queryFn: () =>
      api.list<AudiologistSummary>('/audiologists', {
        region: filters.regionId,
        service: filters.serviceId,
        availability: filters.availability,
        insurance: filters.insurance,
        language: filters.language,
        gender: filters.gender,
        q: filters.q,
        limit: 40,
      }),
    enabled: !isSpecialist,
  });

  if (isSpecialist) return null;

  const items = list.data?.data ?? [];
  const total = list.data?.meta?.total ?? items.length;

  const openFilterSheet = () => {
    setDraft(filters);
    setFilterOpen(true);
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={styles.header}>
        <Text
          numberOfLines={2}
          style={[TYPOGRAPHY.headlineLg, { color: colors.onBackground, flex: 1 }]}
        >
          {t('find.audiologistsTitle')}
        </Text>
        <Pressable
          onPress={openFilterSheet}
          accessibilityRole="button"
          accessibilityLabel={t('find.filters')}
          style={styles.filterBtn}
        >
          <AppIcon name="tune" size={22} color={colors.onSurface} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Pressable
          onPress={() => router.push('/find/location')}
          accessibilityRole="button"
          accessibilityLabel={t('find.guidedSearch')}
          style={({ pressed }) => [styles.pillAction, pressed && { opacity: 0.85 }]}
        >
          <AppIcon name="location_on" size={18} color={colors.primary} />
          <Text
            numberOfLines={1}
            style={[TYPOGRAPHY.labelMd, { color: colors.primary, flexShrink: 1 }]}
          >
            {filters.regionName || t('find.guidedSearch')}
          </Text>
        </Pressable>
        <Input
          leftIcon="search"
          placeholder={t('find.searchRegion')}
          value={filters.q ?? ''}
          onChangeText={(q) => setFilters({ q })}
        />

        {/* Active filter chips */}
        {(filters.regionName ||
          activeServiceLabel ||
          filters.insurance ||
          filters.availability ||
          filters.language ||
          filters.gender) && (
          <View style={styles.chipRow}>
            {!!filters.regionName && (
              <Chip
                label={filters.regionName}
                icon="location_on"
                trailingIcon="close"
                onPress={() => setFilters({ regionId: undefined, regionName: undefined })}
              />
            )}
            {!!activeServiceLabel && (
              <Chip
                label={activeServiceLabel}
                trailingIcon="close"
                onPress={() => setFilters({ serviceId: undefined, serviceName: undefined })}
              />
            )}
            {!!filters.insurance && (
              <Chip
                label={insuranceLabel(filters.insurance)}
                trailingIcon="close"
                onPress={() => setFilters({ insurance: undefined })}
              />
            )}
            {!!filters.availability && (
              <Chip
                label={availabilityLabel(filters.availability)}
                trailingIcon="close"
                onPress={() => setFilters({ availability: '' })}
              />
            )}
            {!!filters.language && (
              <Chip
                label={filters.language === 'sw' ? 'Kiswahili' : 'English'}
                trailingIcon="close"
                onPress={() => setFilters({ language: '' })}
              />
            )}
            {!!filters.gender && (
              <Chip
                label={genderLabel(filters.gender)}
                trailingIcon="close"
                onPress={() => setFilters({ gender: '' })}
              />
            )}
          </View>
        )}

        {/* Result Count + Verified Shield */}
        <View style={styles.countRow}>
          <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
            {t('find.availableCount', { count: total })}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <AppIcon name="verified_user" size={16} color={colors.primary} />
            <Text style={[TYPOGRAPHY.labelSm, { color: colors.onPrimaryContainer }]}>
              {t('common.verified')}
            </Text>
          </View>
        </View>

        {list.isLoading ? (
          <SkeletonList count={3} />
        ) : list.isError ? (
          <ErrorState onRetry={() => void list.refetch()} />
        ) : items.length === 0 ? (
          <View style={{ gap: 16 }}>
            <EmptyState
              icon="person_search"
              title={t('find.emptyTitle')}
              body={t('find.emptyBody')}
              actionLabel={t('find.changeService')}
              onAction={() => router.push('/find/service')}
              secondaryLabel={t('find.changeLocation')}
              onSecondary={() => router.push('/find/location')}
            />
            {!!cfg.data?.supportPhone && (
              <Card soft style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <AppIcon name="call" size={24} color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
                    {t('find.needHelp')}
                  </Text>
                  <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onPrimaryContainer }]}>
                    {cfg.data.supportPhone}
                  </Text>
                </View>
                <Button
                  label={t('find.callNow')}
                  onPress={() => openPhone(cfg.data!.supportPhone)}
                  style={{ minHeight: 48, paddingHorizontal: 14 }}
                />
              </Card>
            )}
          </View>
        ) : (
          <View style={{ gap: 14 }}>
            {items.map((a) => (
              <AudiologistCard
                key={a.id}
                item={a}
                onOpenProfile={() => router.push(`/audiologist/${a.id}`)}
                onBook={() => {
                  startBooking(a);
                  navigateWithPhoneGate(`/book/${a.id}/datetime`, 'booking');
                }}
                onCall={() => setContactTarget({ name: a.clinic.name, phone: cfg.data?.supportPhone || '' })}
              />
            ))}
          </View>
        )}

        {user?.role === 'specialist' && (
          <Pressable
            onPress={() => router.push('/specialist/register')}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.joinCard,
              pressed && { borderColor: colors.primary },
            ]}
          >
          <View style={styles.joinIcon}>
            <AppIcon name="medical_services" size={22} color={colors.primary} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
              {t('specialist.entryTitle')}
            </Text>
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
              {t('specialist.entrySub')}
            </Text>
          </View>
          <AppIcon name="chevron_right" size={20} color={colors.primary} />
        </Pressable>
        )}
      </ScrollView>

      {/* Filter Bottom Sheet */}
      <BottomSheet
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        title={t('find.filters')}
        right={
          <Pressable
            onPress={() => {
              setDraft({});
              resetFilters();
              setFilterOpen(false);
            }}
          >
            <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary, marginRight: 8 }]}>
              {t('common.reset')}
            </Text>
          </Pressable>
        }
      >
        <View style={{ gap: 8 }}>
          <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
            {t('find.availability')}
          </Text>
          <View style={styles.chipRow}>
            {(
              [
                ['today', t('find.today')],
                ['tomorrow', t('find.tomorrow')],
                ['week', t('find.thisWeek')],
              ] as const
            ).map(([k, lbl]) => (
              <Chip
                key={k}
                label={lbl}
                selected={draft.availability === k}
                onPress={() => setDraft((d) => ({ ...d, availability: d.availability === k ? '' : k }))}
              />
            ))}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
            {t('find.insurance')}
          </Text>
          <View style={styles.chipRow}>
            {['NHIF', 'Cash', 'AAR', 'Jubilee'].map((ins) => (
              <Chip
                key={ins}
                label={insuranceLabel(ins)}
                selected={draft.insurance === ins}
                onPress={() => setDraft((d) => ({ ...d, insurance: d.insurance === ins ? '' : ins }))}
              />
            ))}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
            {t('find.language')}
          </Text>
          <View style={styles.chipRow}>
            {(
              [
                ['en', 'English'],
                ['sw', 'Kiswahili'],
              ] as const
            ).map(([k, lbl]) => (
              <Chip
                key={k}
                label={lbl}
                selected={draft.language === k}
                onPress={() => setDraft((d) => ({ ...d, language: d.language === k ? '' : k }))}
              />
            ))}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
            {t('find.genderPref')}
          </Text>
          <View style={styles.chipRow}>
            {(
              [
                ['', t('find.any')],
                ['female', t('find.female')],
                ['male', t('find.male')],
              ] as const
            ).map(([k, lbl]) => (
              <Chip
                key={k || 'any'}
                label={lbl}
                selected={(draft.gender ?? '') === k}
                onPress={() => setDraft((d) => ({ ...d, gender: k }))}
              />
            ))}
          </View>
        </View>

        <Button
          label={t('find.showResults')}
          onPress={() => {
            setFilters(draft);
            setFilterOpen(false);
          }}
        />
      </BottomSheet>

      <ContactSheet
        visible={!!contactTarget}
        onClose={() => setContactTarget(null)}
        clinicName={contactTarget?.name ?? ''}
        phone={contactTarget?.phone ?? ''}
      />
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    header: {
      paddingHorizontal: SPACING.page,
      paddingTop: 12,
      paddingBottom: 10,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    pillAction: {
      alignSelf: 'flex-start',
      maxWidth: '100%',
      minHeight: 48,
      paddingHorizontal: 16,
      borderRadius: RADIUS.full,
      backgroundColor: colors.primaryContainer,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    filterBtn: {
      width: 48,
      height: 48,
      borderRadius: RADIUS.full,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    body: {
      paddingHorizontal: SPACING.page,
      paddingBottom: 32,
      gap: 14,
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    countRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    joinCard: {
      minHeight: 68,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.primaryContainer,
      borderRadius: RADIUS.default,
      borderWidth: 1,
      borderColor: colors.outline,
      padding: SPACING.md,
      marginTop: 4,
    },
    joinIcon: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.md,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
