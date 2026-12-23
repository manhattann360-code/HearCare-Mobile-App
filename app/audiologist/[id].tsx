import React, { useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { AudiologistDetail } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { usePhoneGate } from '@/hooks/usePhoneGate';
import { useBookingStore } from '@/store/useBookingStore';
import { eatDateStr, openDirections, openPhone, openWhatsApp } from '@/utils/time';
import { TopBar } from '@/components/TopBar';
import { Avatar, ErrorState, SkeletonList } from '@/components/StateViews';
import { AppIcon } from '@/components/AppIcon';
import { Button } from '@/components/Button';
import { Card, Pill } from '@/components/Card';
import { ContactSheet } from '@/components/AudiologistCard';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function AudiologistProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const lang = useAuthStore((s) => s.language);
  const { navigateWithPhoneGate } = usePhoneGate();
  const startBooking = useBookingStore((s) => s.startBooking);
  const [contactOpen, setContactOpen] = useState(false);

  const detail = useQuery({
    queryKey: ['audiologist', id, lang],
    queryFn: () => api.get<AudiologistDetail>(`/audiologists/${id}`),
    enabled: !!id,
  });

  const a = detail.data;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar
        right={
          a ? (
            <Pressable
              onPress={() =>
                void Share.share({
                  message: `${a.name} (${a.clinic.name}, ${a.clinic.region}) — HearCare Tanzania`,
                })
              }
              accessibilityRole="button"
              accessibilityLabel={t('common.share')}
              style={styles.shareBtn}
            >
              <AppIcon name="share" size={20} color={colors.onSurface} />
            </Pressable>
          ) : undefined
        }
      />

      {detail.isLoading ? (
        <View style={{ padding: SPACING.page }}>
          <SkeletonList count={3} />
        </View>
      ) : detail.isError || !a ? (
        <View style={{ padding: SPACING.page }}>
          <ErrorState onRetry={() => void detail.refetch()} />
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {/* Header Card */}
            <Card style={{ alignItems: 'center', gap: 10 }}>
              <Avatar uri={a.photoUrl} initials={a.initials} size={88} />
              <Text style={[TYPOGRAPHY.headlineMd, { color: colors.onSurface, textAlign: 'center' }]}>
                {a.name}
              </Text>
              <Pill label={`${a.title} · ${t('common.verified')}`} tone="blue" icon="verified_user" />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <AppIcon name="local_hospital" size={18} color={colors.primary} />
                <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>{a.clinic.name}</Text>
              </View>
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                {t('common.yearsExperience', { count: a.yearsExperience })}
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {a.languages.map((l) => (
                  <Pill key={l} label={l === 'sw' ? 'Kiswahili' : 'English'} tone="neutral" />
                ))}
              </View>
            </Card>

            {/* About */}
            {!!a.bio && (
              <View style={{ gap: 8 }}>
                <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
                  {t('find.about')}
                </Text>
                <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>{a.bio}</Text>
              </View>
            )}

            {/* Services */}
            <View style={{ gap: 8 }}>
              <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
                {t('find.services')}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {a.services.map((s) => (
                  <Pill key={s.id} label={s.name} tone="blue" />
                ))}
              </View>
            </View>

            {/* Clinic Card */}
            <View style={{ gap: 8 }}>
              <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
                {t('find.clinic')}
              </Text>
              <Card style={{ gap: 14 }}>
                <View style={{ gap: 4 }}>
                  <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                    {a.clinic.name}
                  </Text>
                  <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                    {[a.clinic.addressLine, a.clinic.district, a.clinic.region].filter(Boolean).join(', ')}
                  </Text>
                </View>

                <Pressable
                  onPress={() =>
                    openDirections({
                      lat: a.clinic.lat,
                      lng: a.clinic.lng,
                      query: `${a.clinic.name} ${a.clinic.addressLine}`,
                    })
                  }
                  style={styles.mapBox}
                >
                  <AppIcon name="map" size={28} color={colors.primary} />
                  <Text style={[TYPOGRAPHY.labelMd, { color: colors.onPrimaryContainer }]}>
                    {t('home.getDirections')}
                  </Text>
                </Pressable>

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  {!!(a.clinic.phone || a.contactPhone) && (
                    <Button
                      label={t('find.callClinic')}
                      variant="secondary"
                      icon="call"
                      onPress={() => openPhone(a.clinic.phone || a.contactPhone)}
                      style={{ flex: 1 }}
                    />
                  )}
                  {!!(a.clinic.whatsapp || a.clinic.phone) && (
                    <Button
                      label={t('find.whatsapp')}
                      variant="secondary"
                      icon="chat"
                      onPress={() => openWhatsApp(a.clinic.whatsapp || a.clinic.phone)}
                      style={{ flex: 1, backgroundColor: colors.successContainer }}
                    />
                  )}
                </View>

                {a.clinic.openingHours.length > 0 && (
                  <View style={styles.hoursBox}>
                    <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
                      {t('find.openingHours')}
                    </Text>
                    {a.clinic.openingHours.map((h, i) => (
                      <View key={i} style={styles.hourRow}>
                        <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                          {h.label}
                        </Text>
                        <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                          {h.hours}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </Card>
            </View>

            {/* Next available slots */}
            {a.nextSlots.length > 0 && (
              <View style={{ gap: 8 }}>
                <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
                  {t('find.nextAvailable')}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {a.nextSlots.map((slot) => (
                    <Pressable
                      key={slot.startAt}
                      onPress={() => {
                        startBooking(a, {
                          startAt: slot.startAt,
                          date: eatDateStr(slot.startAt),
                        });
                        navigateWithPhoneGate(`/book/${a.id}/datetime`, 'booking');
                      }}
                      style={styles.slotChip}
                    >
                      <Text style={[TYPOGRAPHY.labelMd, { color: colors.onPrimaryContainer }]}>
                        {slot.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <Button
              label={t('find.bookAppointment')}
              onPress={() => {
                startBooking(a);
                navigateWithPhoneGate(`/book/${a.id}/datetime`, 'booking');
              }}
              style={{ flex: 1 }}
            />
            <Pressable
              onPress={() => setContactOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={t('find.callClinic')}
              style={styles.callCircle}
            >
              <AppIcon name="call" size={22} color={colors.onSurface} />
            </Pressable>
          </View>

          <ContactSheet
            visible={contactOpen}
            onClose={() => setContactOpen(false)}
            clinicName={a.clinic.name}
            phone={a.clinic.phone || a.contactPhone}
            whatsapp={a.clinic.whatsapp}
          />
        </>
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    shareBtn: {
      width: SPACING.tapMin,
      height: SPACING.tapMin,
      borderRadius: RADIUS.full,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    body: {
      padding: SPACING.page,
      gap: 22,
      paddingBottom: 32,
    },
    mapBox: {
      height: 96,
      borderRadius: RADIUS.md,
      backgroundColor: colors.primaryContainer,
      borderWidth: 1,
      borderColor: colors.outline,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
    },
    hoursBox: {
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
      paddingTop: 12,
      gap: 6,
    },
    hourRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    slotChip: {
      minHeight: 48,
      paddingHorizontal: 16,
      borderRadius: RADIUS.full,
      backgroundColor: colors.primaryContainer,
      borderWidth: 1,
      borderColor: colors.primary,
      justifyContent: 'center',
    },
    footer: {
      padding: SPACING.page,
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    callCircle: {
      width: SPACING.tapMin,
      height: SPACING.tapMin,
      borderRadius: RADIUS.full,
      borderWidth: 2,
      borderColor: colors.outline,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
