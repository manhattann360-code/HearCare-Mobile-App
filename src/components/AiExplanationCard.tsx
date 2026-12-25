import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '@/api/client';
import type { AiExplanation } from '@/api/types';
import { useAuthStore } from '@/store/useAuthStore';
import { AppIcon } from '@/components/AppIcon';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export function AiExplanationCard({
  endpoint,
  initialSummary,
  variant = 'screening',
  onExplained,
}: {
  endpoint: string;
  initialSummary?: { en?: AiExplanation; sw?: AiExplanation } | null;
  variant?: 'screening' | 'report';
  onExplained?: (explanation: AiExplanation) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const lang = useAuthStore((s) => s.language);

  const [byLang, setByLang] = useState<{ en?: AiExplanation; sw?: AiExplanation }>(
    initialSummary ?? {},
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialSummary) {
      setByLang((prev) => ({ ...initialSummary, ...prev }));
    }
  }, [initialSummary]);

  const explanation = byLang[lang] ?? null;

  const requestExplanation = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await api.post<AiExplanation>(endpoint, {}, undefined, 45_000);
      setByLang((prev) => ({ ...prev, [lang]: data }));
      onExplained?.(data);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'AI_QUOTA_EXCEEDED') {
        setError(t('ai.quotaExceeded'));
      } else {
        setError(e instanceof ApiError ? e.message : t('ai.errorFallback'));
      }
    } finally {
      setLoading(false);
    }
  };

  const ctaLabel =
    variant === 'report' ? t('ai.explainReportBtn') : t('ai.explainScreeningBtn');
  const promptBody =
    variant === 'report' ? t('ai.explainReportHint') : t('ai.explainScreeningHint');

  if (!explanation) {
    return (
      <Card style={styles.card}>
        <View style={styles.headerRow}>
          <View style={styles.iconBox}>
            <AppIcon name="auto_awesome" size={20} color={colors.primary} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
              {t('ai.cardTitle')}
            </Text>
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, fontSize: 14 }]}>
              {promptBody}
            </Text>
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
              {t('ai.loading')}
            </Text>
          </View>
        ) : (
          <Button
            label={ctaLabel}
            variant="secondary"
            icon="auto_awesome"
            onPress={() => void requestExplanation()}
            style={{ minHeight: 48 }}
          />
        )}

        {!!error && (
          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.error, fontSize: 13 }]}>{error}</Text>
        )}
      </Card>
    );
  }

  return (
    <Card style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.iconBox}>
          <AppIcon name="auto_awesome" size={20} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[TYPOGRAPHY.labelSm, { color: colors.primary }]}>
            {t('ai.summaryBadge')}
          </Text>
          <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
            {explanation.headline}
          </Text>
        </View>
      </View>

      {!!explanation.urgentWarning && (
        <View style={styles.urgentBox}>
          <AppIcon name="warning" size={18} color={colors.error} />
          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.error, flex: 1, fontSize: 14 }]}>
            {explanation.urgentWarning}
          </Text>
        </View>
      )}

      <View style={styles.section}>
        <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
          {t('ai.whatItMeans')}
        </Text>
        <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
          {explanation.whatItMeans}
        </Text>
      </View>

      {explanation.keyPoints.length > 0 && (
        <View style={styles.section}>
          <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
            {t('ai.keyPoints')}
          </Text>
          <View style={{ gap: 6 }}>
            {explanation.keyPoints.map((pt, idx) => (
              <View key={idx} style={styles.bulletRow}>
                <View style={styles.bulletDot} />
                <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, flex: 1 }]}>
                  {pt}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {variant !== 'report' && explanation.questionsForDoctor.length > 0 && (
        <View style={styles.section}>
          <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
            {t('ai.questionsForDoctor')}
          </Text>
          <View style={{ gap: 6 }}>
            {explanation.questionsForDoctor.map((q, idx) => (
              <View key={idx} style={styles.bulletRow}>
                <Text style={[TYPOGRAPHY.labelSm, { color: colors.primary, width: 18 }]}>
                  {idx + 1}.
                </Text>
                <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, flex: 1 }]}>
                  {q}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      <View style={styles.section}>
        <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
          {t('ai.nextSteps')}
        </Text>
        <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
          {explanation.nextSteps}
        </Text>
      </View>

      <View style={styles.disclaimerRow}>
        <AppIcon name="info" size={14} color={colors.onSurfaceVariant} />
        <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant, flex: 1 }]}>
          {explanation.disclaimer || t('ai.disclaimer')}
        </Text>
      </View>
    </Card>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      gap: SPACING.md,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
    },
    iconBox: {
      width: 40,
      height: 40,
      borderRadius: RADIUS.md,
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
    },
    loadingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 10,
    },
    urgentBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      padding: 12,
      borderRadius: RADIUS.md,
      backgroundColor: colors.errorContainer,
      borderWidth: 1,
      borderColor: colors.error,
    },
    section: {
      gap: 4,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
    },
    bulletRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
    },
    bulletDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.primary,
      marginTop: 8,
    },
    disclaimerRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 6,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
    },
  });
