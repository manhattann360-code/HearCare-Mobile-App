import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { AppNotification } from '@/api/types';
import { useSpecialistMode } from '@/hooks/useSpecialistMode';
import { useAuthStore } from '@/store/useAuthStore';
import { eatDateStr, formatEatTime } from '@/utils/time';
import { TopBar } from '@/components/TopBar';
import { AppIcon } from '@/components/AppIcon';
import { EmptyState, ErrorState, SkeletonList } from '@/components/StateViews';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function NotificationsScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const accessToken = useAuthStore((s) => s.accessToken);
  const lang = useAuthStore((s) => s.language);
  const { isSpecialist } = useSpecialistMode();

  const q = useQuery({
    queryKey: ['notifications', accessToken, lang],
    queryFn: () => api.list<AppNotification>('/me/notifications'),
    enabled: !!accessToken,
  });

  const markAll = async () => {
    await api.post('/me/notifications/read-all');
    void qc.invalidateQueries({ queryKey: ['notifications'] });
  };

  const openItem = async (n: AppNotification) => {
    if (!n.readAt) {
      await api.post(`/me/notifications/${n.id}/read`).catch(() => {});
      void qc.invalidateQueries({ queryKey: ['notifications'] });
    }
    if (n.type === 'application') {
      router.push(isSpecialist ? '/(tabs)/specialist' : '/specialist/status');
    } else if (n.data?.appointmentId) {
      router.push(isSpecialist ? '/(tabs)/specialist' : `/appointment/${n.data.appointmentId}`);
    }
  };

  const items = q.data?.data ?? [];
  const todayStr = eatDateStr(new Date());
  const todayItems = items.filter((n) => eatDateStr(n.createdAt) === todayStr);
  const earlierItems = items.filter((n) => eatDateStr(n.createdAt) !== todayStr);

  const renderGroup = (title: string, list: AppNotification[]) => {
    if (!list.length) return null;
    return (
      <View style={{ gap: 10 }}>
        <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurfaceVariant }]}>{title}</Text>
        {list.map((n) => {
          const unread = !n.readAt;
          const icon =
            n.type === 'reminder'
              ? 'notifications_active'
              : n.type === 'booking_cancelled'
                ? 'warning'
                : n.type === 'application'
                  ? 'medical_services'
                  : 'check_circle';
          return (
            <Pressable
              key={n.id}
              onPress={() => void openItem(n)}
              style={[styles.card, unread && styles.cardUnread]}
            >
              <View
                style={[
                  styles.iconCircle,
                  { backgroundColor: unread ? colors.surface : colors.surfaceVariant },
                ]}
              >
                <AppIcon name={icon} size={22} color={colors.primary} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>{n.title}</Text>
                <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>{n.body}</Text>
                <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                  {formatEatTime(n.createdAt)}
                </Text>
              </View>
              {unread && <View style={styles.dot} />}
            </Pressable>
          );
        })}
      </View>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar
        title={t('notifications.title')}
        right={
          accessToken && items.some((n) => !n.readAt) ? (
            <Pressable onPress={() => void markAll()}>
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
                {t('notifications.markAllRead')}
              </Text>
            </Pressable>
          ) : undefined
        }
      />

      <ScrollView contentContainerStyle={styles.body}>
        {!accessToken ? (
          <EmptyState
            icon="notifications"
            title={t('bookings.guestTitle')}
            body={t('notifications.emptyBody')}
            actionLabel={t('auth.signInPhone')}
            onAction={() => router.push('/(auth)/phone')}
          />
        ) : q.isLoading ? (
          <SkeletonList count={3} />
        ) : q.isError ? (
          <ErrorState onRetry={() => void q.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            icon="notifications"
            title={t('notifications.emptyTitle')}
            body={t('notifications.emptyBody')}
          />
        ) : (
          <View style={{ gap: 20 }}>
            {renderGroup(t('notifications.today'), todayItems)}
            {renderGroup(t('notifications.earlier'), earlierItems)}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      padding: SPACING.page,
      gap: 16,
    },
    card: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      borderRadius: RADIUS.default,
      padding: SPACING.lg,
    },
    cardUnread: {
      backgroundColor: colors.primaryContainer,
      borderColor: colors.primary,
    },
    iconCircle: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.primary,
      marginTop: 6,
    },
  });
