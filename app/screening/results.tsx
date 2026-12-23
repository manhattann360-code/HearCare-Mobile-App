import React from 'react';
import { ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { TopBar } from '@/components/TopBar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { AppIcon } from '@/components/AppIcon';
import { AudiogramChart } from '@/components/AudiogramChart';
import { AiExplanationCard } from '@/components/AiExplanationCard';
import { useAuthStore } from '@/store/useAuthStore';
import { useBookingStore } from '@/store/useBookingStore';
import {
  formatClinicalShareReport,
  getHeadphoneProfileLabel,
  getWhoGradeLabel,
  resolveEarEvaluations,
} from '@/screening/clinicalGrading';
import type {
  AudiometryEvaluationResult,
  EarHearingGrade,
  EarScreeningOutcome,
} from '@/screening/types';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function ScreeningResultsScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams<{ resultData?: string }>();
  const setFilters = useBookingStore((s) => s.setFilters);
  const lang = useAuthStore((s) => s.language);

  let resultData: any = {};
  try {
    if (params.resultData) {
      resultData = JSON.parse(params.resultData);
    }
  } catch {
    resultData = {};
  }

  const isPass = resultData.result === 'pass';
  const hasRedFlags = Boolean(resultData.hasRedFlags);
  const audiometry = resultData.audiometry;
  const isAudiometry = resultData.testType === 'audiometry' && Boolean(audiometry);
  const recommendations: string[] = resultData.recommendations ?? [];
  const profileName: string | undefined = resultData.profile?.name;
  const profileAge: number | null | undefined = resultData.profile?.age;

  const earEval = isAudiometry ? resolveEarEvaluations(audiometry, hasRedFlags) : null;
  const needsReferral =
    isAudiometry && !hasRedFlags && earEval
      ? earEval.rightResult === 'refer' || earEval.leftResult === 'refer'
      : !isPass;

  const handleBookAudiologist = () => {
    setFilters({ serviceName: t('screening.referralServiceName') });
    router.push('/(tabs)/doctors');
  };

  const handleShareDoctor = async () => {
    if (!isAudiometry) return;
    const message = formatClinicalShareReport(
      resultData as AudiometryEvaluationResult,
      lang,
    );
    try {
      await Share.share({ message });
    } catch {
      /* ignore share cancel */
    }
  };

  const renderEarResultCard = (opts: {
    earCode: 'R' | 'L';
    earLabel: string;
    accentColor: string;
    outcome: EarScreeningOutcome;
    pta4: number;
    grade: EarHearingGrade;
  }) => {
    const earPassed = opts.outcome === 'pass';
    const badgeBg = earPassed ? colors.successContainerStrong : colors.warningContainerStrong;
    const badgeFg = earPassed ? colors.onSuccessContainer : colors.onWarningContainer;
    const badgeLabel = earPassed ? t('screening.earPassBadge') : t('screening.earReferBadge');
    const gradeLabel = getWhoGradeLabel(opts.grade, lang);
    const meaningText = earPassed
      ? t('screening.earPassMeaning')
      : t('screening.earReferMeaning', { pta4: opts.pta4, grade: gradeLabel });
    const recommendationText = earPassed
      ? t('screening.earPassRecommendation')
      : t('screening.earReferRecommendation');

    return (
      <Card
        key={opts.earCode}
        style={[
          styles.earResultCard,
          { borderLeftColor: opts.accentColor },
        ]}
      >
        <View style={styles.earCardHeader}>
          <View style={styles.earTitleRow}>
            <View style={[styles.earBadgeDot, { backgroundColor: opts.accentColor }]}>
              <Text style={[styles.earBadgeLetter, { color: colors.onPrimary }]}>
                {opts.earCode}
              </Text>
            </View>
            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
              {opts.earLabel}
            </Text>
          </View>

          <View style={[styles.statusPill, { backgroundColor: badgeBg }]}>
            <AppIcon
              name={earPassed ? 'check_circle' : 'warning'}
              size={16}
              color={badgeFg}
            />
            <Text style={[TYPOGRAPHY.labelSm, { color: badgeFg }]}>
              {badgeLabel}
            </Text>
          </View>
        </View>

        <View style={styles.ptaValueBlock}>
          <Text style={[TYPOGRAPHY.headlineLg, styles.tabularNums, { color: colors.onSurface }]}>
            {opts.pta4} dB HL
          </Text>
          <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
            {t('screening.ptaAverageLabel')}
          </Text>
        </View>

        <View style={styles.gradePillRow}>
          <View style={styles.gradePill}>
            <Text style={[TYPOGRAPHY.labelMd, styles.tabularNums, { color: colors.onPrimaryContainer }]}>
              {gradeLabel}
            </Text>
          </View>
        </View>

        <View style={styles.earDetailsBlock}>
          <View style={styles.earDetailSection}>
            <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
              {t('screening.earMeaningLabel')}
            </Text>
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
              {meaningText}
            </Text>
          </View>

          <View style={styles.earDetailSection}>
            <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurface }]}>
              {t('screening.earRecommendationLabel')}
            </Text>
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
              {recommendationText}
            </Text>
          </View>
        </View>
      </Card>
    );
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('screening.resultsTitle')} />
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {isAudiometry && !hasRedFlags && earEval ? (
          <>
            {/* Profile & Section Header */}
            <View style={styles.summaryHeader}>
              {!!profileName && (
                <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurfaceVariant }]}>
                  {profileName}
                  {profileAge ? ` · ${t('screening.ageYears', { age: profileAge })}` : ''}
                </Text>
              )}
              <Text style={[TYPOGRAPHY.headlineMd, { color: colors.onBackground }]}>
                {t('screening.earSummaryTitle')}
              </Text>
            </View>

            {/* Separate Right Ear Result Card */}
            {renderEarResultCard({
              earCode: 'R',
              earLabel: t('screening.rightEar'),
              accentColor: colors.earRight,
              outcome: earEval.rightResult,
              pta4: earEval.rightPta4,
              grade: earEval.rightGrade,
            })}

            {/* Separate Left Ear Result Card */}
            {renderEarResultCard({
              earCode: 'L',
              earLabel: t('screening.leftEar'),
              accentColor: colors.earLeft,
              outcome: earEval.leftResult,
              pta4: earEval.leftPta4,
              grade: earEval.leftGrade,
            })}
          </>
        ) : (
          /* Urgent Red-Flag or Questionnaire Hero Banner */
          <Card
            style={[
              styles.heroCard,
              isPass ? styles.passBorder : styles.referBorder,
            ]}
          >
            <View
              style={[
                styles.iconCircle,
                { backgroundColor: isPass ? colors.successContainerStrong : colors.warningContainerStrong },
              ]}
            >
              <AppIcon
                name={isPass ? 'check_circle' : 'warning'}
                size={38}
                color={isPass ? colors.onSuccessContainer : colors.onWarningContainer}
              />
            </View>

            {!!profileName && (
              <Text style={[TYPOGRAPHY.labelMd, { color: colors.onSurfaceVariant }]}>
                {profileName}
                {profileAge ? ` · ${t('screening.ageYears', { age: profileAge })}` : ''}
              </Text>
            )}

            <Text
              style={[
                TYPOGRAPHY.headlineMd,
                {
                  color: isPass ? colors.onSuccessContainer : colors.onWarningContainer,
                  textAlign: 'center',
                },
              ]}
            >
              {isPass ? t('screening.passTitle') : t('screening.referTitle')}
            </Text>

            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
              {isPass ? t('screening.passDesc') : t('screening.referDesc')}
            </Text>

            {!isAudiometry && (
              <View style={styles.gradePill}>
                <Text style={[TYPOGRAPHY.labelMd, styles.tabularNums, { color: colors.onPrimaryContainer }]}>
                  {t('screening.scoreLabel', {
                    score: resultData.totalScore ?? 0,
                    max: resultData.maxScore ?? 40,
                  })}
                </Text>
              </View>
            )}
          </Card>
        )}

        {/* Urgent Red-Flag Alert */}
        {hasRedFlags && (
          <Card
            style={{
              backgroundColor: colors.errorContainer,
              borderColor: colors.error,
              gap: 6,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <AppIcon name="warning" size={20} color={colors.error} />
              <Text style={[TYPOGRAPHY.titleMd, { color: colors.onErrorContainer }]}>
                {t('screening.urgentTitle')}
              </Text>
            </View>
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onErrorContainer }]}>
              {t('screening.urgentResultBanner')}
            </Text>
          </Card>
        )}

        {/* 8-Frequency Clinical Audiogram */}
        {isAudiometry && !hasRedFlags && (
          <Card style={{ gap: 12 }}>
            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
              {t('screening.audiogramTitle')}
            </Text>

            <AudiogramChart
              leftThresholds={audiometry.leftThresholds}
              rightThresholds={audiometry.rightThresholds}
              leftNoResponse={audiometry.leftNoResponse}
              rightNoResponse={audiometry.rightNoResponse}
            />
          </Card>
        )}

        {/* Test Quality Metadata */}
        {isAudiometry && !hasRedFlags && (
          <Card style={{ gap: 10 }}>
            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
              {t('screening.testQualityTitle')}
            </Text>

            <View style={styles.metaStrip}>
              <Text style={[TYPOGRAPHY.labelSm, styles.tabularNums, { color: colors.onSurfaceVariant }]}>
                {t('screening.qualityNoise', { db: audiometry.ambientNoiseDb })}
              </Text>
              <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                {getHeadphoneProfileLabel(audiometry.headphoneProfile, lang)}
              </Text>
              <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                {t('screening.qualityReliability', {
                  level: t(`screening.reliability_${audiometry.reliability}`),
                })}
              </Text>
            </View>
          </Card>
        )}

        {/* Clinical Disclaimer Reminder */}
        <Card soft style={styles.disclaimerBox}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <AppIcon name="info" size={20} color={colors.primary} />
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface, flex: 1, lineHeight: 19, fontSize: 13 }]}>
              {resultData.disclaimer || t('screening.disclaimerNotice')}
            </Text>
          </View>
        </Card>

        {/* Recommendations */}
        {recommendations.length > 0 && (
          <Card style={{ gap: 12 }}>
            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
              {t('screening.recommendationsTitle')}
            </Text>
            {recommendations.map((rec, index) => (
              <View key={index} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                <View style={styles.bulletDot} />
                <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, flex: 1 }]}>
                  {rec}
                </Text>
              </View>
            ))}
          </Card>
        )}

        {/* On-demand Gemini AI Plain-Language Summary */}
        {typeof resultData.id === 'string' && /^[a-f0-9]{24}$/i.test(resultData.id) && (
          <AiExplanationCard
            endpoint={`/screening/${resultData.id}/explain`}
            initialSummary={resultData.aiSummary ?? null}
            variant="screening"
          />
        )}

        {/* Actions */}
        <View style={{ gap: 12, marginTop: SPACING.xs }}>
          {(needsReferral || hasRedFlags) && (
            <Button
              label={t('screening.bookReferral')}
              onPress={handleBookAudiologist}
              icon="calendar_month"
            />
          )}

          {isAudiometry && (
            <Button
              variant={!needsReferral && !hasRedFlags ? 'primary' : 'secondary'}
              label={t('screening.shareDoctorReport')}
              onPress={() => void handleShareDoctor()}
              icon="share"
            />
          )}

          <Button
            variant="outline"
            label={t('screening.viewPassport')}
            onPress={() => router.push('/passport')}
            icon="badge"
          />

          <Button
            variant="ghost"
            label={t('screening.retake')}
            onPress={() => router.replace('/screening')}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      padding: SPACING.lg,
      gap: SPACING.md,
      paddingBottom: SPACING.xxl,
    },
    summaryHeader: {
      gap: 4,
    },
    earResultCard: {
      borderLeftWidth: 4,
      gap: 12,
    },
    earCardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    earTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    earBadgeDot: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    earBadgeLetter: {
      fontWeight: '700',
      fontSize: 13,
    },
    statusPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: RADIUS.full,
    },
    ptaValueBlock: {
      gap: 2,
    },
    gradePillRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
    },
    earDetailsBlock: {
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
      paddingTop: SPACING.sm,
      gap: SPACING.sm,
    },
    earDetailSection: {
      gap: 2,
    },
    heroCard: {
      alignItems: 'center',
      gap: 10,
      padding: SPACING.xl,
      borderWidth: 2,
    },
    passBorder: {
      borderColor: colors.successContainerStrong,
      backgroundColor: colors.successContainer,
    },
    referBorder: {
      borderColor: colors.warning,
      backgroundColor: colors.warningContainer,
    },
    iconCircle: {
      width: 68,
      height: 68,
      borderRadius: 34,
      alignItems: 'center',
      justifyContent: 'center',
    },
    gradePill: {
      backgroundColor: colors.primaryContainer,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: RADIUS.full,
    },
    metaStrip: {
      gap: 4,
    },
    disclaimerBox: {
      borderLeftWidth: 4,
      borderLeftColor: colors.primary,
    },
    bulletDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.primary,
      marginTop: 8,
    },
    tabularNums: {
      fontVariant: ['tabular-nums'],
    },
  });
