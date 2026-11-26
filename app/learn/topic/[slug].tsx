import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { ArticleSummary, Topic } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { TopBar } from '@/components/TopBar';
import { AppIcon } from '@/components/AppIcon';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState, ErrorState, SkeletonList } from '@/components/StateViews';
import { CARD_SHADOW, COLORS, RADIUS, SPACING, TYPOGRAPHY } from '@/theme/tokens';

export default function LearnTopicScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const { t } = useTranslation();
  const lang = useAuthStore((s) => s.language);

  const topics = useQuery({
    queryKey: ['topics', lang],
    queryFn: () => api.get<Topic[]>('/topics'),
  });
  const topic = topics.data?.find((tp) => tp.slug === slug);

  const articles = useQuery({
    queryKey: ['articles', 'topic', slug, lang],
    queryFn: async () => (await api.list<ArticleSummary>('/articles', { topic: slug, limit: 30 })).data,
    enabled: !!slug,
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }}>
      <TopBar title={topic?.name || t('learn.topics')} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {articles.isLoading ? (
          <SkeletonList count={3} />
        ) : articles.isError ? (
          <ErrorState onRetry={() => void articles.refetch()} />
        ) : (articles.data?.length ?? 0) === 0 ? (
          <EmptyState icon="menu_book" title={t('learn.noResults', { q: topic?.name || slug })} />
        ) : (
          <View style={{ gap: 12 }}>
            {articles.data?.map((a) => (
              <Pressable
                key={a.id}
                onPress={() => router.push(`/learn/article/${a.slug}`)}
                style={[styles.articleCard, CARD_SHADOW]}
              >
                {a.heroImageUrl ? (
                  <Image source={{ uri: a.heroImageUrl }} style={styles.thumb} resizeMode="cover" />
                ) : (
                  <View style={[styles.thumb, styles.thumbFallback]}>
                    <AppIcon name="menu_book" size={28} color={COLORS.primary} />
                  </View>
                )}
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[TYPOGRAPHY.labelSm, { color: COLORS.onPrimaryContainer }]}>
                    {a.tag.toUpperCase()} · {t('home.minRead', { count: a.readMinutes })}
                  </Text>
                  <Text style={[TYPOGRAPHY.titleMd, { color: COLORS.onSurface }]}>{a.title}</Text>
                  <Text numberOfLines={2} style={[TYPOGRAPHY.bodyMd, { color: COLORS.onSurfaceVariant }]}>
                    {a.summary}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}

        {/* Amber Warning Card */}
        <Card style={styles.warningCard}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <AppIcon name="warning" size={22} color={COLORS.warning} />
            <Text style={[TYPOGRAPHY.titleMd, { color: COLORS.onWarningContainer }]}>
              {t('learn.whenToSeeTitle')}
            </Text>
          </View>
          <Text style={[TYPOGRAPHY.bodyMd, { color: COLORS.onSurface }]}>
            {t('learn.whenToSeeBody')}
          </Text>
          <Button label={t('home.findTitle')} onPress={() => router.push('/find/location')} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  body: {
    padding: SPACING.page,
    gap: 20,
    paddingBottom: 32,
  },
  articleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.outline,
    borderRadius: RADIUS.default,
    padding: 12,
  },
  thumb: {
    width: 90,
    height: 90,
    borderRadius: RADIUS.md,
  },
  thumbFallback: {
    backgroundColor: COLORS.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  warningCard: {
    backgroundColor: COLORS.warningContainer,
    borderColor: COLORS.warning,
    gap: 10,
  },
});
