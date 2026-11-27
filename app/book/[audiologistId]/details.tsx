import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { AudiologistDetail } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { useBookingStore } from '@/store/useBookingStore';
import { TopBar } from '@/components/TopBar';
import { Input } from '@/components/Input';
import { Button } from '@/components/Button';
import { AppIcon } from '@/components/AppIcon';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function BookServiceDetailsScreen() {
  const { audiologistId } = useLocalSearchParams<{ audiologistId: string }>();
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const lang = useAuthStore((s) => s.language);
  const draft = useBookingStore((s) => s.draft);
  const updateDraft = useBookingStore((s) => s.updateDraft);

  const audQuery = useQuery({
    queryKey: ['audiologist', audiologistId, lang],
    queryFn: () => api.get<AudiologistDetail>(`/audiologists/${audiologistId}`),
    enabled: !!audiologistId,
  });

  const aud = audQuery.data ?? draft.audiologist;
  const services = aud?.services ?? [];
  const slotMinutes = (aud as AudiologistDetail | null)?.slotMinutes ?? 60;

  const [serviceId, setServiceId] = useState(draft.serviceId || services[0]?.id || '');
  const [serviceName, setServiceName] = useState(draft.serviceName || services[0]?.name || '');
  const [bookedForType, setBookedForType] = useState(draft.bookedForType);
  const [bookedForName, setBookedForName] = useState(draft.bookedForName);
  const [bookedForAge, setBookedForAge] = useState(draft.bookedForAge);
  const [note, setNote] = useState(draft.note);

  const activeServiceId = serviceId || services[0]?.id || '';
  const activeServiceName =
    serviceName || services.find((s) => s.id === activeServiceId)?.name || '';

  const onContinue = () => {
    updateDraft({
      serviceId: activeServiceId,
      serviceName: activeServiceName,
      bookedForType,
      bookedForName: bookedForName.trim(),
      bookedForAge: bookedForAge.trim(),
      note: note.trim(),
    });
    router.push(`/book/${audiologistId}/review`);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('booking.title')} step={2} totalSteps={3} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {/* Select a service */}
          <View style={{ gap: 10 }}>
            <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
              {t('booking.selectService')}
            </Text>
            {services.map((s) => {
              const selected = activeServiceId === s.id;
              return (
                <Pressable
                  key={s.id}
                  onPress={() => {
                    setServiceId(s.id);
                    setServiceName(s.name);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  style={[styles.serviceRow, selected && styles.serviceRowActive]}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>{s.name}</Text>
                    <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                      {t('booking.aboutDuration', { min: slotMinutes })}
                    </Text>
                  </View>
                  <View style={[styles.radio, selected && styles.radioOn]}>
                    {selected && <AppIcon name="check" size={16} color={colors.onPrimary} />}
                  </View>
                </Pressable>
              );
            })}
          </View>

          {/* Who is this appointment for */}
          <View style={{ gap: 10 }}>
            <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
              {t('booking.whoFor')}
            </Text>
            <View style={styles.segRow}>
              {(
                [
                  ['self', t('booking.me')],
                  ['child', t('booking.myChild')],
                  ['other', t('booking.someoneElse')],
                ] as const
              ).map(([k, lbl]) => {
                const active = bookedForType === k;
                return (
                  <Pressable
                    key={k}
                    onPress={() => setBookedForType(k)}
                    style={[styles.segBtn, active && styles.segBtnActive]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        TYPOGRAPHY.labelMd,
                        { color: active ? colors.onPrimary : colors.onSurface },
                      ]}
                    >
                      {lbl}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {bookedForType !== 'self' && (
              <View style={{ gap: 12, marginTop: 4 }}>
                <Input
                  label={bookedForType === 'child' ? t('booking.childName') : t('booking.personName')}
                  value={bookedForName}
                  onChangeText={setBookedForName}
                />
                {bookedForType === 'child' && (
                  <Input
                    label={t('booking.age')}
                    keyboardType="number-pad"
                    value={bookedForAge}
                    onChangeText={(v) => setBookedForAge(v.replace(/\D/g, ''))}
                  />
                )}
              </View>
            )}
          </View>

          {/* Optional Note */}
          <Input
            label={t('booking.noteLabel')}
            hint={`${t('booking.noteHint')} (${note.length}/300)`}
            multiline
            numberOfLines={3}
            maxLength={300}
            value={note}
            onChangeText={setNote}
            style={{ minHeight: 90, textAlignVertical: 'top' }}
          />
        </ScrollView>

        <View style={styles.footer}>
          <Button label={t('common.continue')} disabled={!activeServiceId} onPress={onContinue} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      padding: SPACING.page,
      gap: 22,
      paddingBottom: 24,
    },
    serviceRow: {
      minHeight: 72,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.outline,
      borderRadius: RADIUS.default,
      padding: SPACING.lg,
    },
    serviceRowActive: {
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
    radioOn: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    segRow: {
      flexDirection: 'row',
      gap: 6,
      padding: 4,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      borderRadius: RADIUS.default,
    },
    segBtn: {
      flex: 1,
      minHeight: 48,
      borderRadius: RADIUS.md,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 6,
    },
    segBtnActive: {
      backgroundColor: colors.primary,
    },
    footer: {
      padding: SPACING.page,
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
    },
  });
