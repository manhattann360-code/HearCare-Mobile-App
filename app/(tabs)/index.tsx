import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { AppConfig, AppNotification, Appointment, ArticleSummary } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { eatDateStr, formatEatTime, formatShortChipDate, openDirections, openWhatsApp } from '@/utils/time';
import { HearCareLogo } from '@/components/HearCareLogo';
import { AppIcon } from '@/components/AppIcon';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { CARD_SHADOW, COLORS, RADIUS, SPACING, TYPOGRAPHY } from '@/theme/tokens';

export default function HomeDashboardScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const lang = useAuthStore((s) => s.language);
  const tipDismissedDay = useAuthStore((s) => s.tipDismissedDay);
  const dismissTipToday = useAuthStore((s) => s.dismissTipToday);
  const todayKey = eatDateStr(new Date());

  const upcoming = useQuery({
    queryKey: ['appointments', 'upcoming', accessToken],
    queryFn: () => api.get<Appointment[]>('/appointments', { scope: 'upcoming' }),
    enabled: !!accessToken,
  });

  const notifs = useQuery({
    queryKey: ['notifications', accessToken],
    queryFn: () => api.list<AppNotification>('/me/notifications'),
    enabled: !!accessToken,
  });

  const cfg = useQuery({
    queryKey: ['config'],
    queryFn: () => api.get<AppConfig>('/config'),
  });

  const tip = useQuery({
    queryKey: ['tip-today', lang],
    queryFn: () => api.get<{ text: string; articleSlug: string | null }>('/tips/today'),
  });

  const featured = useQuery({
    queryKey: ['articles', 'featured', lang],
    queryFn: async () => (await api.list<ArticleSummary>('/articles', { featured: 'true', limit: 1 })).data[0] ?? null,
  });

  const nextAppt = upcoming.data?.[0] ?? null;
  const unreadCount = notifs.data?.meta?.unread ?? 0;
  const firstName = user?.name?.trim().split(' ')[0];

  const handleTalkToHearCare = () => {
    const phone = cfg.data?.supportWhatsapp || '+255712345678';
    const message =
      lang === 'sw'
        ? 'Habari HearCare 👋🏽 Nahitaji ushauri kuhusu afya ya masikio na kusikia.'
        : 'Hello HearCare 👋🏽 I would like some advice about my hearing health.';
    openWhatsApp(phone, message);
  };

  // 7 Main Quick Access Items requested by user
  const mainButtons = [
    {
      id: 'screen',
      icon: 'hearing',
      title: t('home.screenMyHearing'),
      desc: t('home.screenDesc'),
      color: COLORS.primary,
      bg: COLORS.primaryContainer,
      onPress: () => router.push('/screening'),
    },
    {
      id: 'book',
      icon: 'calendar_month',
      title: t('home.bookAudiologist'),
      desc: t('home.bookDesc'),
      color: '#0284C7',
      bg: '#E0F2FE',
      onPress: () => router.push('/(tabs)/doctors'),
    },
    {
      id: 'passport',
      icon: 'badge',
      title: t('home.myHearingPassport'),
      desc: t('home.passportDesc'),
      color: '#0D9488',
      bg: '#CCFBF1',
      onPress: () => router.push('/passport'),
    },
    {
      id: 'aid',
      icon: 'hearing_aid',
      title: t('home.myHearingAid'),
      desc: 'Care, models & tuning',
      color: '#7C3AED',
      bg: '#EDE9FE',
      onPress: () => router.push('/learn/topic/hearing-aids'),
    },
    {
      id: 'tinnitus',
      icon: 'graphic_eq',
      title: t('home.tinnitus'),
      desc: 'Ringing & buzzing support',
      color: '#EA580C',
      bg: '#FFEDD5',
      onPress: () => router.push('/learn/topic/tinnitus'),
    },
    {
      id: 'dizziness',
      icon: 'cyclone',
      title: t('home.dizzinessBalance'),
      desc: 'Vestibular & balance care',
      color: '#2563EB',
      bg: '#DBEAFE',
      onPress: () => router.push('/learn/topic/dizziness-and-balance'),
    },
    {
      id: 'talk',
      icon: 'support_agent',
      title: t('home.talkToHearCare'),
      desc: 'WhatsApp & consultation',
      color: '#16A34A',
      bg: '#DCFCE7',
      onPress: handleTalkToHearCare,
    },
  ];

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: COLORS.background }}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <View style={styles.brandBadge}>
              <HearCareLogo size={24} />
            </View>
            <Text style={[TYPOGRAPHY.headlineSm, { color: COLORS.onBackground }]}>HearCare</Text>
          </View>

          <View style={styles.topActions}>
            <Pressable
              onPress={() => router.push('/notifications')}
              accessibilityRole="button"
              accessibilityLabel="Notifications"
              style={styles.bellBtn}
            >
              <AppIcon name="notifications" size={22} color={COLORS.onSurface} />
              {unreadCount > 0 && <View style={styles.unreadDot} />}
            </Pressable>

            <Pressable
              onPress={() => router.push('/profile')}
              accessibilityRole="button"
              accessibilityLabel="My profile"
              style={styles.avatarBtn}
            >
              {user?.initials ? (
                <Text style={[TYPOGRAPHY.labelMd, { color: COLORS.onPrimary }]}>{user.initials}</Text>
              ) : (
                <AppIcon name="person" size={22} color={COLORS.onPrimary} />
              )}
            </Pressable>
          </View>
        </View>

        {/* Greeting Banner */}
        <View style={{ gap: 4 }}>
          <Text style={[TYPOGRAPHY.headlineLg, { color: COLORS.onBackground }]}>
            {firstName ? t('home.greeting', { name: firstName }) : t('home.greetingGuest')}
          </Text>
          <Text style={[TYPOGRAPHY.bodyLg, { color: COLORS.onSurfaceVariant }]}>
            {t('home.subtitle')}
          </Text>
        </View>

        {/* Hero Screening CTA Card */}
        <Pressable
          onPress={() => router.push('/screening')}
          style={({ pressed }) => [
            styles.heroScreeningCard,
            CARD_SHADOW,
            pressed && { transform: [{ scale: 0.99 }] },
          ]}
        >
          <View style={{ flex: 1, gap: 6 }}>
            <View style={styles.heroPill}>
              <Text style={styles.heroPillText}>2-MIN CHECK</Text>
            </View>
            <Text style={[TYPOGRAPHY.titleMd, { color: '#FFFFFF', fontSize: 18 }]}>
              {t('home.screenMyHearing')}
            </Text>
            <Text style={[TYPOGRAPHY.bodyMd, { color: '#BAE6FD' }]}>
              {t('home.screenDesc')}
            </Text>
          </View>
          <View style={styles.heroIconBox}>
            <AppIcon name="hearing" size={32} color={COLORS.primary} />
          </View>
        </Pressable>

        {/* Next Appointment Card (if active) */}
        {nextAppt && (
          <Card soft style={{ gap: 14 }}>
            <View style={{ gap: 4 }}>
              <Text style={[TYPOGRAPHY.labelSm, { color: COLORS.onPrimaryContainer }]}>
                {t('home.nextAppointment')}
              </Text>
              <Text style={[TYPOGRAPHY.titleMd, { color: COLORS.onSurface }]}>
                {formatShortChipDate(eatDateStr(nextAppt.startAt), lang)} · {formatEatTime(nextAppt.startAt)}
              </Text>
              <Text style={[TYPOGRAPHY.bodyMd, { color: COLORS.onPrimaryContainer }]}>
                {nextAppt.audiologist.name} · {nextAppt.clinic.name}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <Button
                label={t('home.viewDetails')}
                onPress={() => router.push(`/appointment/${nextAppt.id}`)}
                style={{ paddingHorizontal: 20 }}
              />
              <Pressable
                onPress={() =>
                  openDirections({
                    lat: nextAppt.clinic.lat,
                    lng: nextAppt.clinic.lng,
                    query: `${nextAppt.clinic.name} ${nextAppt.clinic.addressLine}`,
                  })
                }
                style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 48 }}
              >
                <AppIcon name="directions" size={18} color={COLORS.onPrimaryContainer} />
                <Text style={[TYPOGRAPHY.labelMd, { color: COLORS.onPrimaryContainer }]}>
                  {t('home.getDirections')}
                </Text>
              </Pressable>
            </View>
          </Card>
        )}

        {/* Main 7 Buttons List */}
        <View style={{ gap: 12 }}>
          <Text style={[TYPOGRAPHY.titleMd, { color: COLORS.onBackground }]}>
            {lang === 'sw' ? 'Huduma za Haraka' : 'Quick Access'}
          </Text>

          <View style={{ gap: 10 }}>
            {mainButtons.map((btn) => (
              <Pressable
                key={btn.id}
                onPress={btn.onPress}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.menuCard,
                  CARD_SHADOW,
                  pressed && { borderColor: COLORS.primary, transform: [{ scale: 0.99 }] },
                ]}
              >
                <View style={[styles.menuIconBox, { backgroundColor: btn.bg }]}>
                  <AppIcon name={btn.icon} size={24} color={btn.color} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[TYPOGRAPHY.titleMd, { color: COLORS.onSurface }]}>{btn.title}</Text>
                  <Text style={[TYPOGRAPHY.bodyMd, { color: COLORS.onSurfaceVariant, fontSize: 13 }]}>{btn.desc}</Text>
                </View>
                <AppIcon name="chevron_right" size={20} color={COLORS.onSurfaceVariant} />
              </Pressable>
            ))}
          </View>
        </View>

        {/* Find Clinic Near Me 📍 Interactive Banner */}
        <Pressable
          onPress={() => router.push('/find/location')}
          style={({ pressed }) => [
            styles.clinicBanner,
            CARD_SHADOW,
            pressed && { borderColor: COLORS.primary, transform: [{ scale: 0.99 }] },
          ]}
        >
          <View style={styles.clinicIconBox}>
            <AppIcon name="location_on" size={26} color="#DC2626" />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[TYPOGRAPHY.titleMd, { color: COLORS.onSurface }]}>
              {t('home.findClinicNearMe')}
            </Text>
            <Text style={[TYPOGRAPHY.bodyMd, { color: COLORS.onSurfaceVariant, fontSize: 13 }]}>
              {t('home.clinicNearMeDesc')}
            </Text>
          </View>
          <AppIcon name="chevron_right" size={22} color={COLORS.onSurfaceVariant} />
        </Pressable>

        {/* Daily Ear-Care Tip */}
        {tip.data && tipDismissedDay !== todayKey && (
          <Card style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <AppIcon name="tips_and_updates" size={22} color={COLORS.primary} />
                <Text style={[TYPOGRAPHY.titleMd, { color: COLORS.onSurface }]}>
                  {t('home.dailyTip')}
                </Text>
              </View>
              <Pressable
                onPress={() => void dismissTipToday(todayKey)}
                accessibilityRole="button"
                accessibilityLabel="Dismiss tip"
                style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}
              >
                <AppIcon name="close" size={20} color={COLORS.onSurfaceVariant} />
              </Pressable>
            </View>
            <Text style={[TYPOGRAPHY.bodyMd, { color: COLORS.onSurfaceVariant }]}>
              {tip.data.text}
            </Text>
            <Pressable
              onPress={() => router.push('/(tabs)/learn')}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40 }}
            >
              <Text style={[TYPOGRAPHY.labelMd, { color: COLORS.primary }]}>{t('home.readMore')}</Text>
              <AppIcon name="arrow_forward" size={18} color={COLORS.primary} />
            </Pressable>
          </Card>
        )}

        {/* Featured Guide */}
        {featured.data && (
          <View style={{ gap: 12 }}>
            <Text style={[TYPOGRAPHY.headlineSm, { color: COLORS.onBackground }]}>
              {t('home.featuredGuide')}
            </Text>
            <Pressable
              onPress={() => router.push(`/learn/article/${featured.data!.slug}`)}
              style={({ pressed }) => [
                styles.featuredCard,
                CARD_SHADOW,
                pressed && { borderColor: COLORS.primary },
              ]}
            >
              {featured.data.heroImageUrl ? (
                <Image
                  source={{ uri: featured.data.heroImageUrl }}
                  style={styles.featuredImg}
                  resizeMode="cover"
                />
              ) : (
                <View style={[styles.featuredImg, styles.featuredFallback]}>
                  <AppIcon name="menu_book" size={30} color={COLORS.primary} />
                </View>
              )}
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[TYPOGRAPHY.labelSm, { color: COLORS.onPrimaryContainer }]}>
                  {featured.data.tag.toUpperCase()} · {t('home.minRead', { count: featured.data.readMinutes })}
                </Text>
                <Text style={[TYPOGRAPHY.titleMd, { color: COLORS.onSurface }]}>
                  {featured.data.title}
                </Text>
              </View>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.page,
    paddingTop: 12,
    paddingBottom: 32,
    gap: SPACING.lg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandBadge: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primaryContainer,
    borderWidth: 1,
    borderColor: COLORS.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bellBtn: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadDot: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.error,
    borderWidth: 2,
    borderColor: COLORS.surface,
  },
  avatarBtn: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroScreeningCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F2F4A',
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  heroPill: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
    alignSelf: 'flex-start',
  },
  heroPillText: {
    ...TYPOGRAPHY.labelSm,
    color: '#BAE6FD',
    fontSize: 10,
    letterSpacing: 0.6,
  },
  heroIconBox: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.outline,
    paddingVertical: 12,
    paddingHorizontal: SPACING.md,
    minHeight: 68,
  },
  menuIconBox: {
    width: 46,
    height: 46,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clinicBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#FEF2F2',
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: '#FECACA',
    padding: SPACING.md,
    minHeight: 72,
  },
  clinicIconBox: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featuredCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.default,
    borderWidth: 1,
    borderColor: COLORS.outline,
    padding: 12,
  },
  featuredImg: {
    width: 96,
    height: 92,
    borderRadius: RADIUS.md,
  },
  featuredFallback: {
    backgroundColor: COLORS.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
