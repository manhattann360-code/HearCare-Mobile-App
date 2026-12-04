import React, { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { ArticleDetail, ArticleSummary, Topic } from '@/api/types';
import { useSpecialistMode } from '@/hooks/useSpecialistMode';
import { useAuthStore } from '@/store/useAuthStore';
import { getOfflineArticles, removeOfflineArticle } from '@/utils/offlineArticles';
import { AppIcon } from '@/components/AppIcon';
import { Card, Pill } from '@/components/Card';
import { Input } from '@/components/Input';
import { EmptyState, ErrorState, SkeletonList } from '@/components/StateViews';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function LearnHubScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors, cardShadow } = useTheme();
  const styles = useThemedStyles(createStyles);
  const lang = useAuthStore((s) => s.language);
  const { isSpecialist } = useSpecialistMode();
  const [tab, setTab] = useState<'all' | 'saved'>('all');
  const [search, setSearch] = useState('');
  const [offlineSaved, setOfflineSaved] = useState<ArticleDetail[]>([]);

  const loadOffline = () => {
    void getOfflineArticles().then(setOfflineSaved);
  };

  useEffect(() => {
    loadOffline();
  }, [tab]);

  const topics = useQuery({
    queryKey: ['topics', lang],
    queryFn: () => api.get<Topic[]>('/topics'),
  });

  const articles = useQuery({
    queryKey: ['articles', 'hub', search.trim(), lang],
    queryFn: async () =>
      (await api.list<ArticleSummary>('/articles', { q: search.trim(), limit: 12 })).data,
  });

  const searching = search.trim().length > 0;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={styles.header}>
        <Text style={[TYPOGRAPHY.headlineLg, { color: colors.onBackground, flex: 1 }]}>
          {t('learn.title')}
        </Text>
        <Pressable
          onPress={() => setTab((c) => (c === 'all' ? 'saved' : 'all'))}
          accessibilityRole="button"
          accessibilityLabel={t('learn.saved')}
          style={styles.iconBtn}
        >
          <AppIcon
            name={tab === 'saved' ? 'bookmark' : 'bookmark_border'}
            size={22}
            color={tab === 'saved' ? colors.primary : colors.onSurface}
          />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Input
          leftIcon="search"
          placeholder={t('learn.searchPlaceholder')}
          value={search}
          onChangeText={setSearch}
        />

        {/* Tabs: All topics | Saved */}
        <View style={styles.tabs} accessibilityRole="tablist">
          {(['all', 'saved'] as const).map((k) => {
            const active = tab === k;
            return (
              <Pressable
                key={k}
                onPress={() => setTab(k)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[styles.tab, active && styles.tabActive]}
              >
                <Text
                  style={[
                    TYPOGRAPHY.labelLg,
                    { color: active ? colors.onPrimary : colors.onSurfaceVariant },
                  ]}
                >
                  {k === 'all' ? t('learn.allTopics') : t('learn.saved')}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {tab === 'saved' ? (
          offlineSaved.length === 0 ? (
            <EmptyState
              icon="bookmark_border"
              title={t('learn.savedEmpty')}
              body={t('learn.savedEmptyBody')}
            />
          ) : (
            <View style={{ gap: 12 }}>
              {offlineSaved.map((a) => (
                <Card key={a.id} style={{ gap: 10 }}>
                  <Pressable
                    onPress={() => router.push(`/learn/article/${a.slug}`)}
                    style={{ gap: 6 }}
                  >
                    <Pill label={t('learn.availableOffline')} tone="green" icon="download_done" />
                    <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>{a.title}</Text>
                    <Text numberOfLines={2} style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                      {a.summary}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={async () => setOfflineSaved(await removeOfflineArticle(a.id))}
                    style={{ alignSelf: 'flex-start', paddingVertical: 6 }}
                  >
                    <Text style={[TYPOGRAPHY.labelMd, { color: colors.error }]}>
                      {t('learn.removeSaved')}
                    </Text>
                  </Pressable>
                </Card>
              ))}
            </View>
          )
        ) : (
          <>
            {!searching && (
              <View style={{ gap: 12 }}>
                <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
                  {t('learn.topics')}
                </Text>
                {topics.isLoading ? (
                  <SkeletonList count={2} />
                ) : topics.isError ? (
                  <ErrorState onRetry={() => void topics.refetch()} />
                ) : (
                  <View style={styles.topicGrid}>
                    {topics.data?.map((tp) => (
                      <Pressable
                        key={tp.id}
                        onPress={() => router.push(`/learn/topic/${tp.slug}`)}
                        style={({ pressed }) => [
                          styles.topicCard,
                          pressed && { borderColor: colors.primary },
                        ]}
                      >
                        <View style={styles.topicIcon}>
                          <AppIcon name={tp.icon} size={22} color={colors.primary} />
                        </View>
                        <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                          {tp.name}
                        </Text>
                        <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                          {t('learn.articleCount', { count: tp.articleCount })}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            )}

            <View style={{ gap: 12 }}>
              <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
                {t('learn.recommended')}
              </Text>
              {articles.isLoading ? (
                <SkeletonList count={2} />
              ) : articles.isError ? (
                <ErrorState onRetry={() => void articles.refetch()} />
              ) : (articles.data?.length ?? 0) === 0 ? (
                <EmptyState
                  icon="search"
                  title={t('learn.noResults', { q: search.trim() })}
                />
              ) : (
                articles.data?.map((a) => (
                  <Pressable
                    key={a.id}
                    onPress={() => router.push(`/learn/article/${a.slug}`)}
                    style={({ pressed }) => [
                      styles.articleCard,
                      cardShadow,
                      pressed && { borderColor: colors.primary },
                    ]}
                  >
                    {a.heroImageUrl ? (
                      <Image
                        source={{ uri: a.heroImageUrl }}
                        style={styles.thumb}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={[styles.thumb, styles.thumbFallback]}>
                        <AppIcon name="menu_book" size={28} color={colors.primary} />
                      </View>
                    )}
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={[TYPOGRAPHY.labelSm, { color: colors.onPrimaryContainer }]}>
                        {t(`learn.tags.${a.tag}`, { defaultValue: a.tag }).toUpperCase()} ·{' '}
                        {t('home.minRead', { count: a.readMinutes })}
                      </Text>
                      <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                        {a.title}
                      </Text>
                      <Text
                        numberOfLines={2}
                        style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}
                      >
                        {a.summary}
                      </Text>
                    </View>
                  </Pressable>
                ))
              )}
            </View>

            {/* Bottom CTA Card */}
            {!isSpecialist && (
              <Card soft style={{ gap: 8 }}>
                <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                  {t('learn.ctaTitle')}
                </Text>
                <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onPrimaryContainer }]}>
                  {t('learn.ctaBody')}
                </Text>
                <Pressable
                  onPress={() => router.push('/find/location')}
                  style={{ minHeight: 44, justifyContent: 'center' }}
                >
                  <Text style={[TYPOGRAPHY.labelLg, { color: colors.primary }]}>
                    {t('home.findTitle')} →
                  </Text>
                </Pressable>
              </Card>
            )}
          </>
        )}
      </ScrollView>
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
      gap: 8,
    },
    iconBtn: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    body: {
      paddingHorizontal: SPACING.page,
      paddingBottom: 32,
      gap: 20,
    },
    tabs: {
      flexDirection: 'row',
      gap: 8,
      padding: 4,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      borderRadius: RADIUS.default,
    },
    tab: {
      flex: 1,
      minHeight: 48,
      borderRadius: RADIUS.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tabActive: {
      backgroundColor: colors.primary,
    },
    topicGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
    },
    topicCard: {
      width: '48.4%',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      borderRadius: RADIUS.default,
      padding: 12,
      gap: 8,
    },
    topicIcon: {
      width: 40,
      height: 40,
      borderRadius: RADIUS.md,
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
    },
    articleCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      borderRadius: RADIUS.default,
      padding: 12,
    },
    thumb: {
      width: 92,
      height: 92,
      borderRadius: RADIUS.md,
    },
    thumbFallback: {
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
