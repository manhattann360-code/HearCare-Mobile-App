import React, { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { ArticleDetail } from '@/api/types';
import { useSpecialistMode } from '@/hooks/useSpecialistMode';
import { useAuthStore } from '@/store/useAuthStore';
import { getOfflineArticle, removeOfflineArticle, saveArticleOffline } from '@/utils/offlineArticles';
import { TopBar } from '@/components/TopBar';
import { AppIcon } from '@/components/AppIcon';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { BlockRenderer } from '@/components/BlockRenderer';
import { ErrorState, SkeletonList } from '@/components/StateViews';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function ArticleReaderScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const lang = useAuthStore((s) => s.language);
  const accessToken = useAuthStore((s) => s.accessToken);
  const { isSpecialist } = useSpecialistMode();

  const [scale, setScale] = useState(1);
  const [sizeBarOpen, setSizeBarOpen] = useState(false);
  const [savedOffline, setSavedOffline] = useState(false);
  const [cachedArticle, setCachedArticle] = useState<ArticleDetail | null>(null);

  useEffect(() => {
    if (!slug) return;
    void getOfflineArticle(slug).then((hit) => {
      if (hit) {
        setSavedOffline(true);
        setCachedArticle(hit);
      }
    });
  }, [slug]);

  const query = useQuery({
    queryKey: ['article', slug, lang],
    queryFn: () => api.get<ArticleDetail>(`/articles/${slug}`),
    enabled: !!slug,
  });

  const a = query.data ?? cachedArticle;

  const toggleSaveOffline = async () => {
    if (!a) return;
    if (savedOffline) {
      await removeOfflineArticle(a.id);
      setSavedOffline(false);
      if (accessToken) void api.del(`/me/saved-articles/${a.id}`).catch(() => {});
    } else {
      await saveArticleOffline(a);
      setSavedOffline(true);
      if (accessToken) void api.put(`/me/saved-articles/${a.id}`).catch(() => {});
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar
        title={a?.topic?.name || ''}
        right={
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Pressable
              onPress={() => setSizeBarOpen((v) => !v)}
              accessibilityRole="button"
              accessibilityLabel={t('learn.textSize')}
              style={styles.topIcon}
            >
              <AppIcon name="text_fields" size={20} color={colors.onSurface} />
            </Pressable>
            <Pressable
              onPress={() => void toggleSaveOffline()}
              accessibilityRole="button"
              accessibilityLabel={savedOffline ? t('learn.savedOfflineBtn') : t('learn.saveOffline')}
              style={styles.topIcon}
            >
              <AppIcon
                name={savedOffline ? 'bookmark' : 'bookmark_border'}
                size={20}
                color={colors.primary}
              />
            </Pressable>
          </View>
        }
      />

      {sizeBarOpen && (
        <View style={styles.sizeBar}>
          <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>{t('learn.textSize')}</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable
              onPress={() => setScale((s) => Math.max(0.85, Number((s - 0.15).toFixed(2))))}
              style={styles.sizeBtn}
            >
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>A-</Text>
            </Pressable>
            <Pressable
              onPress={() => setScale((s) => Math.min(1.5, Number((s + 0.15).toFixed(2))))}
              style={[styles.sizeBtn, { backgroundColor: colors.primary, borderColor: colors.primary }]}
            >
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.onPrimary }]}>A+</Text>
            </Pressable>
          </View>
        </View>
      )}

      {query.isLoading && !a ? (
        <View style={{ padding: SPACING.page }}>
          <SkeletonList count={3} />
        </View>
      ) : !a ? (
        <View style={{ padding: SPACING.page }}>
          <ErrorState onRetry={() => void query.refetch()} />
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            <View style={{ gap: 8 }}>
              <Text style={[TYPOGRAPHY.labelSm, { color: colors.onPrimaryContainer }]}>
                {t(`learn.tags.${a.tag}`, { defaultValue: a.tag }).toUpperCase()} ·{' '}
                {t('home.minRead', { count: a.readMinutes })}
              </Text>
              <Text style={[TYPOGRAPHY.headlineLg, { color: colors.onBackground, fontSize: 24 * scale, lineHeight: 32 * scale }]}>
                {a.title}
              </Text>
            </View>

            {!!a.heroImageUrl && (
              <Image source={{ uri: a.heroImageUrl }} style={styles.heroImg} resizeMode="cover" />
            )}

            <BlockRenderer blocks={a.blocks ?? []} scale={scale} />

            {/* Medically Reviewed Footer */}
            <Card style={{ backgroundColor: colors.surfaceVariant, borderColor: colors.outlineVariant, gap: 8 }}>
              {a.reviewedBy?.name && (
                <View style={{ gap: 2 }}>
                  <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
                    {t('learn.reviewedBy')}
                  </Text>
                  <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                    {a.reviewedBy.name}
                    {a.reviewedBy.credential ? `, ${a.reviewedBy.credential}` : ''}
                  </Text>
                </View>
              )}
              <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                {t('learn.disclaimer')}
              </Text>
            </Card>
          </ScrollView>

          <View style={styles.footer}>
            <Button
              label={savedOffline ? t('learn.savedOfflineBtn') : t('learn.saveOffline')}
              variant="outline"
              icon={savedOffline ? 'download_done' : 'download'}
              onPress={() => void toggleSaveOffline()}
              style={{ flex: 1 }}
            />
            {!isSpecialist && (
              <Button
                label={t('home.findTitle')}
                onPress={() => router.push('/find/location')}
                style={{ flex: 1 }}
              />
            )}
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    topIcon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sizeBar: {
      marginHorizontal: SPACING.page,
      marginBottom: 8,
      padding: 12,
      borderRadius: RADIUS.default,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sizeBtn: {
      minHeight: 40,
      paddingHorizontal: 14,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.surfaceVariant,
      justifyContent: 'center',
    },
    body: {
      padding: SPACING.page,
      gap: 18,
      paddingBottom: 32,
    },
    heroImg: {
      width: '100%',
      height: 200,
      borderRadius: RADIUS.default,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.surfaceVariant,
    },
    footer: {
      padding: SPACING.page,
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
      flexDirection: 'row',
      gap: 10,
    },
  });
