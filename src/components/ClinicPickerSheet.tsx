import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { RegisteredClinic, RegisteredClinicSpecialist } from '@/api/types';
import { BottomSheet } from '@/components/BottomSheet';
import { Input } from '@/components/Input';
import { AppIcon } from '@/components/AppIcon';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export function ClinicPickerSheet({
  visible,
  selectedClinicId,
  selectedSpecialistId,
  onSelect,
  onClose,
}: {
  visible: boolean;
  selectedClinicId: string | null;
  selectedSpecialistId?: string | null;
  onSelect: (clinic: RegisteredClinic, specialist: RegisteredClinicSpecialist | null) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [search, setSearch] = useState('');

  const clinicsQuery = useQuery({
    queryKey: ['registered-clinics'],
    queryFn: () => api.get<RegisteredClinic[]>('/clinics'),
    enabled: visible,
    staleTime: 60_000,
  });

  const filtered = useMemo(() => {
    const list = clinicsQuery.data ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.district.toLowerCase().includes(q) ||
        c.regionName.toLowerCase().includes(q) ||
        (c.specialists ?? []).some(
          (s) => s.name.toLowerCase().includes(q) || s.title.toLowerCase().includes(q),
        ),
    );
  }, [clinicsQuery.data, search]);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('followUp.clinicPickerTitle')}
    >
      <View style={{ gap: SPACING.sm }}>
        <Input
          placeholder={t('followUp.clinicPickerSearch')}
          value={search}
          onChangeText={setSearch}
        />

        <ScrollView style={{ maxHeight: 380 }} contentContainerStyle={{ gap: 10 }}>
          {filtered.length === 0 ? (
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, textAlign: 'center', paddingVertical: 16 }]}>
              {t('followUp.clinicPickerEmpty')}
            </Text>
          ) : (
            filtered.map((c) => {
              const specs = c.specialists ?? [];
              const loc = [c.district, c.regionName].filter(Boolean).join(', ');
              const singleSpec = specs.length === 1 ? specs[0] : null;
              const isClinicSelected = c.id === selectedClinicId;

              // Single specialist in this clinic: clinic + doctor are one selectable card
              if (singleSpec) {
                const active =
                  isClinicSelected &&
                  (!selectedSpecialistId || selectedSpecialistId === singleSpec.id);
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => {
                      onSelect(c, singleSpec);
                      onClose();
                    }}
                    style={[styles.clinicRow, active && styles.clinicRowActive]}
                  >
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text
                        style={[
                          TYPOGRAPHY.titleMd,
                          { color: active ? colors.primary : colors.onSurface },
                        ]}
                      >
                        {c.name}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <AppIcon name="person" size={15} color={colors.primary} />
                        <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface, flex: 1 }]}>
                          {singleSpec.name} · {singleSpec.title}
                        </Text>
                      </View>
                      {!!loc && (
                        <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, fontSize: 12 }]}>
                          {loc}
                        </Text>
                      )}
                    </View>
                    <AppIcon
                      name={active ? 'check_circle' : 'chevron_right'}
                      size={22}
                      color={active ? colors.primary : colors.onSurfaceVariant}
                    />
                  </Pressable>
                );
              }

              // Multiple specialists in this clinic: show clinic header + each doctor to choose
              return (
                <View key={c.id} style={styles.multiClinicCard}>
                  <View style={{ gap: 2 }}>
                    <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                      {c.name}
                    </Text>
                    {!!loc && (
                      <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, fontSize: 12 }]}>
                        {loc}
                      </Text>
                    )}
                  </View>
                  <View style={{ gap: 6 }}>
                    {specs.map((sp) => {
                      const active = isClinicSelected && selectedSpecialistId === sp.id;
                      return (
                        <Pressable
                          key={sp.id}
                          onPress={() => {
                            onSelect(c, sp);
                            onClose();
                          }}
                          style={[styles.doctorRow, active && styles.clinicRowActive]}
                        >
                          <AppIcon name="person" size={18} color={colors.primary} />
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[
                                TYPOGRAPHY.labelMd,
                                { color: active ? colors.primary : colors.onSurface },
                              ]}
                            >
                              {sp.name}
                            </Text>
                            <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                              {sp.title}
                            </Text>
                          </View>
                          <AppIcon
                            name={active ? 'check_circle' : 'chevron_right'}
                            size={20}
                            color={active ? colors.primary : colors.onSurfaceVariant}
                          />
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      </View>
    </BottomSheet>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    clinicRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      padding: SPACING.md,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.surface,
      minHeight: 64,
    },
    multiClinicCard: {
      gap: SPACING.sm,
      padding: SPACING.md,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.surface,
    },
    doctorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      paddingHorizontal: SPACING.sm,
      paddingVertical: 10,
      borderRadius: RADIUS.sm,
      borderWidth: 1,
      borderColor: colors.outlineVariant,
      backgroundColor: colors.surfaceVariant,
      minHeight: 48,
    },
    clinicRowActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryContainer,
    },
  });
