import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type {
  AppConfig,
  AppNotification,
  Appointment,
  Lang,
  NextCareSummary,
  Region,
  SpecialistAppointment,
} from '@/api/types';
import { useSpecialistMode } from '@/hooks/useSpecialistMode';
import { usePhoneGate } from '@/hooks/usePhoneGate';
import { useAuthStore } from '@/store/useAuthStore';
import { useBookingStore } from '@/store/useBookingStore';
import {
  eatDateStr,
  formatEatTime,
  formatShortChipDate,
  getSupportWhatsappNumber,
  openDirections,
  openWhatsApp,
} from '@/utils/time';
import { HearCareLogo } from '@/components/HearCareLogo';
import { AppIcon } from '@/components/AppIcon';
import { NextCareCard } from '@/components/NextCareCard';
import { NeedHelpButton } from '@/components/NeedHelpSheet';
import { SkeletonList } from '@/components/StateViews';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

const HERO_IMAGE = require('../../assets/hero-screening.png');

const FALLBACK_REGIONS: { id: string; name: string; slug: string }[] = [
  { id: '', name: 'Dar es Salaam', slug: 'dar-es-salaam' },
  { id: '', name: 'Arusha', slug: 'arusha' },
  { id: '', name: 'Dodoma', slug: 'dodoma' },
  { id: '', name: 'Mwanza', slug: 'mwanza' },
  { id: '', name: 'Kilimanjaro – Moshi', slug: 'kilimanjaro-moshi' },
  { id: '', name: 'Zanzibar', slug: 'zanzibar' },
];

export default function HomeDashboardScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors, isDark, cardShadow, toggleTheme } = useTheme();
  const styles = useThemedStyles(createStyles);

  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const lang = useAuthStore((s) => s.language);
  const setLanguage = useAuthStore((s) => s.setLanguage);
  const tipDismissedDay = useAuthStore((s) => s.tipDismissedDay);
  const dismissTipToday = useAuthStore((s) => s.dismissTipToday);
  const setFilters = useBookingStore((s) => s.setFilters);
  const activeRegionId = useBookingStore((s) => s.filters.regionId);
  const todayKey = eatDateStr(new Date());

  const {
    spState,
    isSpecialist,
    isResolvingRole,
    audiologist: spAud,
    application: spApp,
  } = useSpecialistMode();

  const upcoming = useQuery({
    queryKey: ['appointments', 'upcoming', accessToken, lang],
    queryFn: () => api.get<Appointment[]>('/appointments', { scope: 'upcoming' }),
    enabled: !!accessToken && !isSpecialist && !isResolvingRole,
  });

  const nextCareQuery = useQuery({
    queryKey: ['next-care', accessToken, lang],
    queryFn: () => api.get<NextCareSummary>('/me/next-care'),
    enabled: !!accessToken && !isSpecialist && !isResolvingRole,
  });

  const notifs = useQuery({
    queryKey: ['notifications', accessToken, lang],
    queryFn: () => api.list<AppNotification>('/me/notifications'),
    enabled: !!accessToken,
  });

  const cfg = useQuery({
    queryKey: ['config'],
    queryFn: () => api.get<AppConfig>('/config'),
  });

  const regionsQuery = useQuery({
    queryKey: ['regions'],
    queryFn: () => api.get<Region[]>('/regions'),
    enabled: !isSpecialist && !isResolvingRole,
  });

  const tip = useQuery({
    queryKey: ['tip-today', lang],
    queryFn: () => api.get<{ text: string; articleSlug: string | null }>('/tips/today'),
    enabled: !isSpecialist && !isResolvingRole,
  });

  const [activeTipIdx, setActiveTipIdx] = useState(0);

  const rotatingTips = useMemo(() => {
    const items: {
      id: string;
      category: string;
      text: string;
      route: string;
    }[] = [
      {
        id: 'tinnitus',
        category: t('home.tipCategoryTinnitus'),
        text: t('home.tipTinnitusText'),
        route: '/learn/topic/tinnitus',
      },
      {
        id: 'dizziness',
        category: t('home.tipCategoryDizziness'),
        text: t('home.tipDizzinessText'),
        route: '/learn/topic/dizziness-and-balance',
      },
      {
        id: 'ear-care',
        category: t('home.tipCategoryEarCare'),
        text: t('home.tipEarCareText'),
        route: '/(tabs)/learn',
      },
    ];

    if (tip.data?.text) {
      const apiText = tip.data.text.trim();
      if (apiText && !items.some((item) => item.text === apiText)) {
        items.unshift({
          id: 'daily-api',
          category: t('home.tipCategoryEarCare'),
          text: apiText,
          route: tip.data.articleSlug
            ? `/learn/article/${tip.data.articleSlug}`
            : '/(tabs)/learn',
        });
      }
    }

    return items;
  }, [t, tip.data]);

  useEffect(() => {
    if (rotatingTips.length <= 1) return;
    const id = setInterval(() => {
      setActiveTipIdx((prev) => (prev + 1) % rotatingTips.length);
    }, 15_000);
    return () => clearInterval(id);
  }, [rotatingTips.length]);

  const currentTip = rotatingTips[activeTipIdx % rotatingTips.length];
  const { navigateWithPhoneGate } = usePhoneGate();

  const nextAppt = upcoming.data?.[0] ?? null;
  const unreadCount = notifs.data?.meta?.unread ?? 0;
  const firstName = user?.name?.trim().split(' ')[0];
  const specialistDisplayName = spAud?.name?.trim() || spApp?.name?.trim() || firstName;

  const spToday = useQuery({
    queryKey: ['specialist-appointments', accessToken, 'today', lang],
    queryFn: () => api.get<SpecialistAppointment[]>('/specialist/appointments', { scope: 'today' }),
    enabled: !!accessToken && spState === 'approved',
  });
  const spUpcoming = useQuery({
    queryKey: ['specialist-appointments', accessToken, 'upcoming', lang],
    queryFn: () =>
      api.get<SpecialistAppointment[]>('/specialist/appointments', { scope: 'upcoming' }),
    enabled: !!accessToken && spState === 'approved',
  });

  const todayList = spToday.data ?? [];
  const todayCount = todayList.length;
  const upcomingCount = spUpcoming.data?.length ?? 0;

  const regionPills = (regionsQuery.data?.length ? regionsQuery.data : FALLBACK_REGIONS).slice(
    0,
    6,
  );

  const handleRegionPress = (r: { id: string; name: string }) => {
    if (r.id) {
      setFilters({ regionId: r.id, regionName: r.name });
      router.push('/(tabs)/doctors');
    } else {
      router.push('/find/location');
    }
  };

  const handleTalkToHearCare = () => {
    const phone = getSupportWhatsappNumber(cfg.data?.supportWhatsapp);
    if (!phone) {
      Alert.alert(t('home.talkToHearCare'), t('home.whatsappNotConfigured'));
      return;
    }
    openWhatsApp(phone, t('home.whatsappGreeting'));
  };

  const handleSpecialistSupport = () => {
    const phone = getSupportWhatsappNumber(cfg.data?.supportWhatsapp);
    if (!phone) {
      Alert.alert(t('specialistPortal.supportTitle'), t('home.whatsappNotConfigured'));
      return;
    }
    openWhatsApp(phone, t('specialistPortal.whatsappGreeting'));
  };

  const quickAccessItems = [
    {
      id: 'book',
      icon: 'calendar_month',
      title: t('home.bookAudiologist'),
      desc: t('home.bookDesc'),
      onPress: () => router.push('/(tabs)/doctors'),
    },
    {
      id: 'passport',
      icon: 'badge',
      title: t('home.myHearingPassport'),
      desc: t('home.passportDesc'),
      onPress: () => router.push('/passport'),
    },
    {
      id: 'followup',
      icon: 'assignment',
      title: t('home.followUpTitle'),
      desc: t('home.followUpDesc'),
      onPress: () => router.push('/followup'),
    },
    {
      id: 'aid',
      icon: 'hearing_aid',
      title: t('followUp.hearingAidCheckTitle'),
      desc: t('hearingAid.heroTitle'),
      badge: t('home.comingSoon'),
      onPress: () => router.push('/hearing-aid'),
    },
    {
      id: 'talk',
      icon: 'support_agent',
      title: t('home.talkToHearCare'),
      desc: t('home.talkDesc'),
      onPress: handleTalkToHearCare,
    },
  ];

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Top App Bar */}
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <View style={styles.brandBadge}>
              <HearCareLogo size={24} color={colors.primary} />
            </View>
            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onBackground }]}>HearCare</Text>
          </View>

          <View style={styles.topActions}>
            <View
              style={styles.langSwitch}
              accessibilityRole="radiogroup"
              accessibilityLabel={t('home.langSwitchLabel')}
              aria-label={t('home.langSwitchLabel')}
            >
              {(['en', 'sw'] as Lang[]).map((code) => {
                const active = lang === code;
                return (
                  <Pressable
                    key={code}
                    onPress={() => void setLanguage(code)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                    style={[styles.langBtn, active && styles.langBtnActive]}
                  >
                    <Text
                      style={[
                        styles.langText,
                        { color: active ? colors.onSurface : colors.onSurfaceVariant },
                      ]}
                    >
                      {code.toUpperCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              onPress={() => void toggleTheme(isDark)}
              accessibilityRole="button"
              accessibilityLabel={isDark ? t('profile.switchToDay') : t('profile.switchToNight')}
              style={({ pressed }) => [
                styles.circleBtn,
                pressed && { backgroundColor: colors.surfaceVariant },
              ]}
            >
              <AppIcon
                name={isDark ? 'light_mode' : 'dark_mode'}
                size={19}
                color={colors.onSurface}
              />
            </Pressable>

            <Pressable
              onPress={() => router.push('/notifications')}
              accessibilityRole="button"
              accessibilityLabel={t('notifications.title')}
              style={({ pressed }) => [
                styles.circleBtn,
                pressed && { backgroundColor: colors.surfaceVariant },
              ]}
            >
              <AppIcon name="notifications" size={20} color={colors.onSurface} />
              {unreadCount > 0 && <View style={styles.unreadDot} />}
            </Pressable>

            <Pressable
              onPress={() => router.push('/profile')}
              accessibilityRole="button"
              accessibilityLabel={t('profile.title')}
              style={({ pressed }) => [
                styles.circleBtn,
                styles.avatarBtn,
                pressed && { backgroundColor: colors.primaryPressed },
              ]}
            >
              {user?.initials ? (
                <Text style={styles.initialsText}>{user.initials}</Text>
              ) : (
                <AppIcon name="person" size={20} color={colors.onPrimary} />
              )}
            </Pressable>
          </View>
        </View>

        {/* Greeting */}
        <View style={styles.greetingBlock}>
          <Text style={[TYPOGRAPHY.labelMd, { color: colors.onPrimaryContainer }]}>
            {isSpecialist ? t('specialistPortal.homeKicker') : t('home.kicker')}
          </Text>
          <Text numberOfLines={1} style={[TYPOGRAPHY.headlineLg, { color: colors.onBackground }]}>
            {isSpecialist
              ? specialistDisplayName
                ? t('home.greeting', { name: specialistDisplayName })
                : t('home.greetingGuest')
              : firstName
                ? t('home.greeting', { name: firstName })
                : t('home.greetingGuest')}
          </Text>
          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
            {isSpecialist
              ? spState === 'approved'
                ? t('specialistPortal.homeSubtitleApproved')
                : spState === 'rejected'
                  ? t('specialistPortal.homeSubtitleRejected')
                  : t('specialistPortal.homeSubtitlePending')
              : t('home.subtitle')}
          </Text>
        </View>

        <View style={styles.main}>
          {isResolvingRole ? (
            <SkeletonList count={2} />
          ) : isSpecialist ? (
            <>
              {/* Specialist-only Home: Approved Practice */}
              {spState === 'approved' && spAud && (
                <>
                  <View style={[styles.spPortalCard, cardShadow]}>
                    <View style={styles.spPortalHead}>
                      <View style={styles.specialistBadge}>
                        <AppIcon name="verified" size={16} color={colors.primary} />
                        <Text style={[TYPOGRAPHY.labelSm, { color: colors.primary }]}>
                          {t('specialistPortal.portalBadge')}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.spAvailabilityPill,
                          {
                            backgroundColor: spAud.isActive
                              ? colors.successContainer
                              : colors.warningContainer,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            TYPOGRAPHY.labelSm,
                            {
                              color: spAud.isActive
                                ? colors.onSuccessContainer
                                : colors.onWarningContainer,
                            },
                          ]}
                        >
                          {spAud.isActive
                            ? t('specialistPortal.acceptingBookings')
                            : t('specialistPortal.bookingsPaused')}
                        </Text>
                      </View>
                    </View>

                    <View style={{ gap: 2 }}>
                      <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onSurface }]}>
                        {spAud.name}
                      </Text>
                      <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                        {spAud.title} · {spAud.clinicName}
                      </Text>
                    </View>

                    <View style={styles.spStatsRow}>
                      <View style={styles.spStatBox}>
                        <Text style={[TYPOGRAPHY.headlineSm, styles.tabularNums, { color: colors.primary }]}>
                          {todayCount}
                        </Text>
                        <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                          {t('specialistPortal.todayCountLabel')}
                        </Text>
                      </View>
                      <View style={styles.spStatBox}>
                        <Text style={[TYPOGRAPHY.headlineSm, styles.tabularNums, { color: colors.primary }]}>
                          {upcomingCount}
                        </Text>
                        <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                          {t('specialistPortal.upcomingCountLabel')}
                        </Text>
                      </View>
                    </View>

                    <Pressable
                      onPress={() => router.push('/(tabs)/specialist')}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.spPrimaryBtn,
                        pressed && { backgroundColor: colors.primaryPressed },
                      ]}
                    >
                      <AppIcon name="calendar_month" size={20} color={colors.onPrimary} />
                      <Text style={[TYPOGRAPHY.labelLg, { color: colors.onPrimary }]}>
                        {t('specialistPortal.manageBookingsCta')}
                      </Text>
                    </Pressable>
                  </View>

                  {/* Today's Appointments */}
                  <View style={styles.section}>
                    <View style={styles.sectionHeaderRow}>
                      <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
                        {t('specialistPortal.todayScheduleTitle')}
                      </Text>
                      <Pressable
                        onPress={() => router.push('/(tabs)/specialist')}
                        accessibilityRole="button"
                        style={styles.seeAllBtn}
                      >
                        <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
                          {t('home.seeAll')}
                        </Text>
                      </Pressable>
                    </View>

                    <View style={styles.spListCard}>
                      {spToday.isLoading ? (
                        <View style={{ padding: SPACING.md }}>
                          <SkeletonList count={1} />
                        </View>
                      ) : todayList.length === 0 ? (
                        <View style={styles.spEmptyRow}>
                          <AppIcon name="calendar_month" size={20} color={colors.onSurfaceVariant} />
                          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, flex: 1 }]}>
                            {t('specialistPortal.noAppointmentsToday')}
                          </Text>
                        </View>
                      ) : (
                        todayList.slice(0, 3).map((appt, idx) => {
                          const patientLabel =
                            appt.bookedFor?.type !== 'self' && appt.bookedFor?.name
                              ? `${appt.bookedFor.name} (${appt.patient.name || appt.patient.phone})`
                              : appt.patient.name || appt.patient.phone;
                          const statusLabel =
                            appt.status === 'completed'
                              ? t('bookings.statusCompleted')
                              : appt.status === 'no_show'
                                ? t('bookings.statusNoShow')
                                : appt.status === 'cancelled'
                                  ? t('bookings.statusCancelled')
                                  : t('bookings.statusConfirmed');
                          return (
                            <Pressable
                              key={appt.id}
                              onPress={() => router.push('/(tabs)/specialist')}
                              accessibilityRole="button"
                              style={({ pressed }) => [
                                styles.spListRow,
                                idx > 0 && styles.spRowDivider,
                                pressed && { backgroundColor: colors.surfaceVariant },
                              ]}
                            >
                              <View style={{ flex: 1, gap: 2 }}>
                                <Text style={[TYPOGRAPHY.labelMd, styles.tabularNums, { color: colors.primary }]}>
                                  {formatEatTime(appt.startAt)} EAT
                                </Text>
                                <Text numberOfLines={1} style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                                  {patientLabel}
                                </Text>
                                <Text numberOfLines={1} style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                                  {appt.serviceName}
                                </Text>
                              </View>
                              <View
                                style={[
                                  styles.spStatusBadge,
                                  {
                                    backgroundColor:
                                      appt.status === 'completed'
                                        ? colors.successContainer
                                        : appt.status === 'cancelled' || appt.status === 'no_show'
                                          ? colors.errorContainer
                                          : colors.primaryContainer,
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    TYPOGRAPHY.labelSm,
                                    {
                                      color:
                                        appt.status === 'completed'
                                          ? colors.onSuccessContainer
                                          : appt.status === 'cancelled' || appt.status === 'no_show'
                                            ? colors.onErrorContainer
                                            : colors.onPrimaryContainer,
                                    },
                                  ]}
                                >
                                  {statusLabel}
                                </Text>
                              </View>
                            </Pressable>
                          );
                        })
                      )}
                    </View>
                  </View>

                  {/* Clinic Management */}
                  <View style={styles.section}>
                    <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
                      {t('specialistPortal.practiceToolsTitle')}
                    </Text>

                    <View style={styles.spListCard}>
                      {[
                        {
                          id: 'schedule',
                          icon: 'schedule',
                          title: t('specialistPortal.scheduleTitle'),
                          sub: t('specialistPortal.scheduleRowSub'),
                          onPress: () => router.push('/specialist/schedule'),
                        },
                        {
                          id: 'profile',
                          icon: 'person',
                          title: t('specialistPortal.editProfileTitle'),
                          sub: t('specialistPortal.profileRowSub'),
                          onPress: () => router.push('/specialist/profile-edit'),
                        },
                        {
                          id: 'support',
                          icon: 'support_agent',
                          title: t('specialistPortal.supportTitle'),
                          sub: t('specialistPortal.supportSub'),
                          onPress: handleSpecialistSupport,
                        },
                      ].map((row, idx) => (
                        <Pressable
                          key={row.id}
                          onPress={row.onPress}
                          accessibilityRole="button"
                          style={({ pressed }) => [
                            styles.spListRow,
                            idx > 0 && styles.spRowDivider,
                            pressed && { backgroundColor: colors.surfaceVariant },
                          ]}
                        >
                          <View style={styles.spRowIconBox}>
                            <AppIcon name={row.icon} size={22} color={colors.primary} />
                          </View>
                          <View style={{ flex: 1, gap: 2 }}>
                            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                              {row.title}
                            </Text>
                            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                              {row.sub}
                            </Text>
                          </View>
                          <AppIcon name="chevron_right" size={20} color={colors.onSurfaceVariant} />
                        </Pressable>
                      ))}
                    </View>
                  </View>
                </>
              )}

              {/* Specialist-only Home: Pending or Rejected Application */}
              {(spState === 'pending' || spState === 'rejected') && (
                <>
                  <View style={[styles.spPortalCard, cardShadow]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.md }}>
                      <View
                        style={[
                          styles.spStatusIconBox,
                          {
                            backgroundColor:
                              spState === 'rejected'
                                ? colors.errorContainer
                                : colors.warningContainer,
                          },
                        ]}
                      >
                        <AppIcon
                          name={spState === 'rejected' ? 'error' : 'schedule'}
                          size={24}
                          color={
                            spState === 'rejected'
                              ? colors.onErrorContainer
                              : colors.onWarningContainer
                          }
                        />
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                          {spState === 'rejected'
                            ? t('specialistPortal.statusRejectedTitle')
                            : t('specialistPortal.statusPendingTitle')}
                        </Text>
                        {!!spApp?.facilityName && (
                          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                            {spApp.facilityName}
                          </Text>
                        )}
                      </View>
                    </View>

                    <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                      {spState === 'rejected'
                        ? t('specialistPortal.statusRejectedDesc')
                        : t('specialistPortal.statusPendingDesc')}
                    </Text>

                    {spState === 'rejected' && !!spApp?.rejectionReason && (
                      <View style={styles.spFeedbackBox}>
                        <Text style={[TYPOGRAPHY.labelSm, { color: colors.error }]}>
                          {t('specialistPortal.rejectionReasonLabel')}
                        </Text>
                        <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface }]}>
                          {spApp.rejectionReason}
                        </Text>
                      </View>
                    )}

                    <Pressable
                      onPress={() => router.push('/(tabs)/specialist')}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.spPrimaryBtn,
                        pressed && { backgroundColor: colors.primaryPressed },
                      ]}
                    >
                      <Text style={[TYPOGRAPHY.labelLg, { color: colors.onPrimary }]}>
                        {t('specialistPortal.viewApplicationStatus')}
                      </Text>
                    </Pressable>

                    {spState === 'rejected' && (
                      <Pressable
                        onPress={() => router.push('/specialist/register')}
                        accessibilityRole="button"
                        style={({ pressed }) => [
                          styles.spOutlineBtn,
                          pressed && { borderColor: colors.primary },
                        ]}
                      >
                        <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
                          {t('specialistPortal.reapplyBtn')}
                        </Text>
                      </Pressable>
                    )}
                  </View>

                  <View style={styles.spListCard}>
                    <Pressable
                      onPress={handleSpecialistSupport}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.spListRow,
                        pressed && { backgroundColor: colors.surfaceVariant },
                      ]}
                    >
                      <View style={styles.spRowIconBox}>
                        <AppIcon name="support_agent" size={22} color={colors.primary} />
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                          {t('specialistPortal.supportTitle')}
                        </Text>
                        <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                          {t('specialistPortal.supportSub')}
                        </Text>
                      </View>
                      <AppIcon name="chevron_right" size={20} color={colors.onSurfaceVariant} />
                    </Pressable>
                  </View>
                </>
              )}
            </>
          ) : (
            <>
              {/* 1. Primary Hero Card: Screen My Hearing */}
          <View style={[styles.heroCard, cardShadow]}>
            <Image source={HERO_IMAGE} style={styles.heroPhoto} resizeMode="cover" />

            <View style={styles.badgeRow}>
              <View style={styles.statusBadge}>
                <AppIcon name="schedule" size={16} color={colors.onPrimaryContainer} />
                <Text style={[TYPOGRAPHY.labelSm, { color: colors.onPrimaryContainer }]}>
                  {t('home.heroBadge')}
                </Text>
              </View>
            </View>

            <View style={{ gap: 4 }}>
              <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onSurface }]}>
                {t('home.screenMyHearing')}
              </Text>
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                {t('home.screenHeroDesc')}
              </Text>
            </View>

            <Pressable
              onPress={() => navigateWithPhoneGate('/screening', 'screening')}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.primaryCta,
                pressed && { backgroundColor: colors.primaryPressed },
              ]}
            >
              <AppIcon name="graphic_eq" size={22} color={colors.onPrimary} />
              <Text style={[TYPOGRAPHY.labelLg, { color: colors.onPrimary }]}>
                {t('home.startScreeningCta')}
              </Text>
            </Pressable>
          </View>

          {/* Floating help button lives outside the scroll content */}

          {/* 2. Next Care (Upcoming / Missed / Follow-Up Report) */}
          {nextCareQuery.data ? (
            <NextCareCard data={nextCareQuery.data} />
          ) : nextAppt ? (
            <View style={[styles.nextApptCard, cardShadow]}>
              <View style={styles.nextApptHeader}>
                <Text style={[TYPOGRAPHY.labelSm, { color: colors.onPrimaryContainer }]}>
                  {t('home.nextAppointment')}
                </Text>
                <View style={styles.confirmedPill}>
                  <AppIcon name="check_circle" size={14} color={colors.onSuccessContainer} />
                  <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSuccessContainer }]}>
                    {t('home.confirmed')}
                  </Text>
                </View>
              </View>

              <View style={{ gap: 4 }}>
                <Text style={[TYPOGRAPHY.titleMd, styles.tabularNums, { color: colors.onSurface }]}>
                  {formatShortChipDate(eatDateStr(nextAppt.startAt), lang)} ·{' '}
                  {formatEatTime(nextAppt.startAt)} EAT
                </Text>
                <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onPrimaryContainer }]}>
                  {nextAppt.audiologist.name} · {nextAppt.clinic.name}
                </Text>
              </View>

              <View style={styles.nextApptActions}>
                <Pressable
                  onPress={() => router.push(`/appointment/${nextAppt.id}`)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.apptDetailsBtn,
                    pressed && { backgroundColor: colors.primaryPressed },
                  ]}
                >
                  <Text style={[TYPOGRAPHY.labelMd, { color: colors.onPrimary }]}>
                    {t('home.viewDetails')}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() =>
                    openDirections({
                      lat: nextAppt.clinic.lat,
                      lng: nextAppt.clinic.lng,
                      query: `${nextAppt.clinic.name} ${nextAppt.clinic.addressLine}`,
                    })
                  }
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.directionsLink,
                    pressed && { opacity: 0.75 },
                  ]}
                >
                  <AppIcon name="directions" size={18} color={colors.onPrimaryContainer} />
                  <Text style={[TYPOGRAPHY.labelMd, { color: colors.onPrimaryContainer }]}>
                    {t('home.getDirections')}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {/* 3. Find a Hearing Clinic Near Me + Region Quick Filters */}
          <View style={styles.section}>
            <Pressable
              onPress={() => router.push('/find/location')}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.interactiveCard,
                cardShadow,
                pressed && { borderColor: colors.primary },
              ]}
            >
              <View style={styles.interactiveLeft}>
                <View style={styles.cardIconBox}>
                  <AppIcon name="location_on" size={24} color={colors.onPrimaryContainer} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                    {t('home.findClinicNearMe')}
                  </Text>
                  <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                    {t('home.clinicNearMeDesc')}
                  </Text>
                </View>
              </View>
              <AppIcon name="chevron_right" size={22} color={colors.onSurfaceVariant} />
            </Pressable>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.regionGrid}
              style={styles.regionScroll}
            >
              {regionPills.map((r, index) => {
                const label = r.slug === 'kilimanjaro-moshi' ? 'Moshi' : r.name;
                const selected = !!r.id && r.id === activeRegionId;
                return (
                  <Pressable
                    key={r.slug || r.name}
                    onPress={() => handleRegionPress(r)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={({ pressed }) => [
                      styles.regionPill,
                      selected && styles.regionPillSelected,
                      pressed && { borderColor: colors.primary, backgroundColor: colors.primaryContainer },
                    ]}
                  >
                    {selected ? (
                      <AppIcon name="check" size={18} color={colors.onPrimary} />
                    ) : (
                      index === 0 && <AppIcon name="local_hospital" size={18} color={colors.primary} />
                    )}
                    <Text
                      style={[
                        TYPOGRAPHY.labelMd,
                        { color: selected ? colors.onPrimary : colors.onSurface },
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {/* 4. Quick Access */}
          <View style={styles.section}>
            <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
              {t('home.quickAccess')}
            </Text>

            <View style={styles.groupCard}>
              {quickAccessItems.map((item, idx) => {
                const primary = item.id === 'book';
                return (
                  <Pressable
                    key={item.id}
                    onPress={item.onPress}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.groupRow,
                      idx > 0 && styles.groupRowDivider,
                      pressed && { backgroundColor: colors.surfaceVariant },
                    ]}
                  >
                    <View style={[styles.cardIconBox, primary && { backgroundColor: colors.primary }]}>
                      <AppIcon
                        name={item.icon}
                        size={24}
                        color={primary ? colors.onPrimary : colors.onPrimaryContainer}
                      />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <View style={styles.qaTitleRow}>
                        <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                          {item.title}
                        </Text>
                        {'badge' in item && typeof item.badge === 'string' && item.badge ? (
                          <View style={styles.comingSoonPill}>
                            <Text style={[TYPOGRAPHY.labelSm, { color: colors.onPrimaryContainer }]}>
                              {item.badge}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                        {item.desc}
                      </Text>
                    </View>
                    <AppIcon
                      name="chevron_right"
                      size={22}
                      color={primary ? colors.primary : colors.onSurfaceVariant}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* 5. Rotating Ear-Care, Tinnitus & Balance Tips (dismissible per day) */}
          {currentTip && tipDismissedDay !== todayKey && (
            <View style={[styles.tipCard, cardShadow]}>
              <View style={styles.tipHeader}>
                <View style={styles.tipTitleRow}>
                  <AppIcon name="tips_and_updates" size={22} color={colors.primary} />
                  <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                    {t('home.dailyTip')}
                  </Text>
                </View>
                <Pressable
                  onPress={() => void dismissTipToday(todayKey)}
                  accessibilityRole="button"
                  accessibilityLabel={t('home.dismissTip')}
                  style={styles.dismissBtn}
                >
                  <AppIcon name="close" size={20} color={colors.onSurfaceVariant} />
                </Pressable>
              </View>

              <View style={styles.tipCategoryPill}>
                <Text style={[TYPOGRAPHY.labelSm, { color: colors.onPrimaryContainer }]}>
                  {currentTip.category}
                </Text>
              </View>

              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                {currentTip.text}
              </Text>

              <View style={styles.tipFooterRow}>
                <Pressable
                  onPress={() => router.push(currentTip.route as any)}
                  accessibilityRole="button"
                  style={styles.readMoreLink}
                >
                  <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
                    {t('home.learnMore')}
                  </Text>
                  <AppIcon name="arrow_forward" size={18} color={colors.primary} />
                </Pressable>

                <View style={styles.tipNavRow}>
                  <Pressable
                    onPress={() =>
                      setActiveTipIdx((prev) => (prev - 1 + rotatingTips.length) % rotatingTips.length)
                    }
                    accessibilityRole="button"
                    style={styles.tipNavBtn}
                  >
                    <AppIcon name="chevron_left" size={20} color={colors.onSurfaceVariant} />
                  </Pressable>
                  <View style={styles.tipDotsRow}>
                    {rotatingTips.map((item, idx) => {
                      const active = idx === activeTipIdx % rotatingTips.length;
                      return (
                        <Pressable
                          key={item.id}
                          onPress={() => setActiveTipIdx(idx)}
                          accessibilityRole="button"
                          style={[
                            styles.tipDot,
                            active && { backgroundColor: colors.primary, width: 16 },
                          ]}
                        />
                      );
                    })}
                  </View>
                  <Pressable
                    onPress={() => setActiveTipIdx((prev) => (prev + 1) % rotatingTips.length)}
                    accessibilityRole="button"
                    style={styles.tipNavBtn}
                  >
                    <AppIcon name="chevron_right" size={20} color={colors.onSurfaceVariant} />
                  </Pressable>
                </View>
              </View>
            </View>
          )}

          {/* 7. For Audiologists & ENT Doctors */}
          {spState === 'none' && (
            <View style={[styles.specialistBanner, cardShadow]}>
              <Pressable
                onPress={() => router.push('/specialist/register')}
                accessibilityRole="button"
                style={({ pressed }) => [
                  { gap: SPACING.sm },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <View style={styles.specialistHeader}>
                  <View style={styles.specialistBadge}>
                    <AppIcon name="medical_services" size={16} color={colors.primary} />
                    <Text style={[TYPOGRAPHY.labelSm, { color: colors.primary }]}>
                      {t('specialist.homeBadge')}
                    </Text>
                  </View>
                  <AppIcon name="chevron_right" size={20} color={colors.primary} />
                </View>
                <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                  {t('specialist.homeTitle')}
                </Text>
                <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                  {t('specialist.homeDesc')}
                </Text>
                <View style={styles.specialistCta}>
                  <AppIcon name="person_add" size={18} color={colors.primary} />
                  <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
                    {t('specialist.homeCta')}
                  </Text>
                </View>
              </Pressable>

              <Pressable
                onPress={() => router.push('/specialist/status')}
                accessibilityRole="button"
                style={styles.spStatusLinkRow}
              >
                <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
                  {t('specialistPortal.checkStatusLink')}
                </Text>
                <AppIcon name="chevron_right" size={18} color={colors.primary} />
              </Pressable>
            </View>
          )}
            </>
          )}
        </View>
      </ScrollView>
      {!isSpecialist && !isResolvingRole && (
        <View style={styles.floatingHelp} pointerEvents="box-none">
          <NeedHelpButton floating />
        </View>
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    scrollContent: {
      paddingBottom: 96,
    },
    floatingHelp: {
      position: 'absolute',
      right: SPACING.page,
      bottom: SPACING.lg,
    },
    groupCard: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      borderRadius: RADIUS.default,
      overflow: 'hidden',
    },
    groupRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.md,
      minHeight: 72,
      padding: SPACING.lg,
    },
    groupRowDivider: {
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
    },
    regionScroll: {
      marginHorizontal: -SPACING.page,
    },
    regionPillSelected: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    topBar: {
      paddingHorizontal: SPACING.page,
      paddingTop: SPACING.lg,
      paddingBottom: SPACING.sm,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.sm,
    },
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
    },
    brandBadge: {
      width: 40,
      height: 40,
      borderRadius: RADIUS.md,
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
    },
    topActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
    },
    langSwitch: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 3,
      borderRadius: RADIUS.full,
      backgroundColor: colors.surfaceVariant,
      borderWidth: 1,
      borderColor: colors.outlineVariant,
    },
    langBtn: {
      minHeight: 48,
      paddingHorizontal: 10,
      borderRadius: RADIUS.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    langBtnActive: {
      backgroundColor: colors.surface,
    },
    langText: {
      fontSize: 13,
      fontWeight: '600',
    },
    circleBtn: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.full,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarBtn: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    unreadDot: {
      position: 'absolute',
      top: 11,
      right: 11,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.error,
    },
    initialsText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.onPrimary,
    },
    greetingBlock: {
      paddingHorizontal: SPACING.page,
      paddingTop: SPACING.sm,
      paddingBottom: SPACING.lg,
      gap: SPACING.xs,
    },
    main: {
      paddingHorizontal: SPACING.page,
      gap: SPACING.section,
    },
    heroCard: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      borderRadius: RADIUS.default,
      padding: SPACING.lg,
      gap: SPACING.md,
    },
    heroPhoto: {
      width: '100%',
      height: 160,
      borderRadius: RADIUS.md,
      backgroundColor: colors.primaryContainer,
    },
    badgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    statusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.xs,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.xs,
      borderRadius: RADIUS.full,
      backgroundColor: colors.primaryContainer,
    },
    primaryCta: {
      minHeight: SPACING.tapMin,
      paddingHorizontal: SPACING.xl,
      borderRadius: RADIUS.default,
      backgroundColor: colors.primary,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: SPACING.sm,
      marginTop: SPACING.xs,
    },
    nextApptCard: {
      backgroundColor: colors.primaryContainer,
      borderWidth: 1,
      borderColor: colors.outline,
      borderRadius: RADIUS.default,
      padding: SPACING.lg,
      gap: SPACING.md,
    },
    nextApptHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.sm,
    },
    confirmedPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: RADIUS.full,
      backgroundColor: colors.successContainer,
    },
    nextApptActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.md,
    },
    apptDetailsBtn: {
      minHeight: 48,
      paddingHorizontal: SPACING.lg,
      borderRadius: RADIUS.md,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    directionsLink: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      minHeight: 48,
      paddingHorizontal: SPACING.sm,
    },
    section: {
      gap: SPACING.md,
    },
    interactiveCard: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      borderRadius: RADIUS.default,
      padding: SPACING.lg,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.md,
    },
    interactiveLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.md,
      flex: 1,
    },
    cardIconBox: {
      width: 48,
      height: 48,
      borderRadius: RADIUS.md,
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
    },
    regionGrid: {
      flexDirection: 'row',
      gap: SPACING.sm,
      paddingHorizontal: SPACING.page,
    },
    regionPill: {
      minHeight: 48,
      paddingHorizontal: SPACING.lg,
      borderRadius: RADIUS.full,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.xs,
    },
    tipCard: {
      backgroundColor: colors.surfaceVariant,
      borderRadius: RADIUS.default,
      padding: SPACING.lg,
      gap: SPACING.sm,
    },
    tipHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.sm,
    },
    tipTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      flex: 1,
    },
    dismissBtn: {
      width: 40,
      height: 40,
      marginRight: -8,
      marginTop: -6,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: RADIUS.full,
    },
    readMoreLink: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      minHeight: 48,
      alignSelf: 'flex-start',
    },
    qaTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 8,
    },
    comingSoonPill: {
      backgroundColor: colors.primaryContainer,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: RADIUS.full,
    },
    tipCategoryPill: {
      alignSelf: 'flex-start',
      backgroundColor: colors.primaryContainer,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: RADIUS.full,
    },
    tipFooterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.sm,
    },
    tipNavRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    tipNavBtn: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tipDotsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    tipDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.outlineVariant,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.sm,
    },
    seeAllBtn: {
      minHeight: 48,
      justifyContent: 'center',
      paddingHorizontal: SPACING.xs,
    },
    featuredCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.md,
      backgroundColor: colors.surface,
      borderRadius: RADIUS.default,
      borderWidth: 1,
      borderColor: colors.outline,
      padding: SPACING.md,
    },
    featuredImg: {
      width: 96,
      height: 92,
      borderRadius: RADIUS.md,
    },
    featuredFallback: {
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tabularNums: {
      fontVariant: ['tabular-nums'],
    },
    specialistBanner: {
      backgroundColor: colors.primaryContainer,
      borderWidth: 1,
      borderColor: colors.outline,
      borderRadius: RADIUS.default,
      marginTop: SPACING.sm,
      padding: SPACING.lg,
      gap: SPACING.sm,
    },
    specialistHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    specialistBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: RADIUS.full,
      backgroundColor: colors.primaryContainer,
    },
    specialistCta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 4,
      minHeight: 48,
    },
    spPortalCard: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.primary,
      borderRadius: RADIUS.default,
      padding: SPACING.lg,
      gap: SPACING.md,
    },
    spPortalHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.sm,
      flexWrap: 'wrap',
    },
    spAvailabilityPill: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: RADIUS.full,
    },
    spStatsRow: {
      flexDirection: 'row',
      gap: SPACING.md,
    },
    spStatBox: {
      flex: 1,
      backgroundColor: colors.surfaceVariant,
      borderRadius: RADIUS.md,
      paddingVertical: SPACING.sm,
      paddingHorizontal: SPACING.md,
      gap: 2,
    },
    spPrimaryBtn: {
      minHeight: 52,
      borderRadius: 14,
      backgroundColor: colors.primary,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: SPACING.sm,
      paddingHorizontal: SPACING.lg,
    },
    spOutlineBtn: {
      minHeight: 48,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: SPACING.lg,
    },
    spListCard: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outlineVariant,
      borderRadius: RADIUS.default,
      overflow: 'hidden',
    },
    spListRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.md,
      minHeight: 56,
      paddingHorizontal: SPACING.lg,
      paddingVertical: SPACING.md,
    },
    spRowDivider: {
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
    },
    spRowIconBox: {
      width: 40,
      height: 40,
      borderRadius: RADIUS.md,
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
    },
    spEmptyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.md,
      minHeight: 56,
      paddingHorizontal: SPACING.lg,
      paddingVertical: SPACING.md,
    },
    spStatusBadge: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: RADIUS.full,
    },
    spFeedbackBox: {
      backgroundColor: colors.surfaceVariant,
      borderLeftWidth: 3,
      borderLeftColor: colors.error,
      borderRadius: RADIUS.sm,
      padding: SPACING.md,
      gap: 4,
    },
    spStatusIconBox: {
      width: 48,
      height: 48,
      borderRadius: RADIUS.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    spStatusLinkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: SPACING.sm,
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
      minHeight: 48,
    },
  });
