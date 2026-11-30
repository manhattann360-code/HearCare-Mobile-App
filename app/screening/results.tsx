import React, { useState } from 'react';
import { ScrollView, Share, StyleSheet, Switch, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { TopBar } from '@/components/TopBar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { AppIcon } from '@/components/AppIcon';
import { AudiogramChart } from '@/components/AudiogramChart';
import { useAuthStore } from '@/store/useAuthStore';
import { useBookingStore } from '@/store/useBookingStore';
import {
  formatClinicalShareReport,
  getHeadphoneProfileLabel,
  getWhoGradeLabel,
} from '@/screening/clinicalGrading';
import type { AudiometryEvaluationResult } from '@/screening/types';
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

  const [showSpeechBanana, setShowSpeechBanana] = useState(true);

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

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('screening.resultsTitle')} />
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Result Hero Banner */}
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

          {isAudiometry ? (
            <View style={styles.gradePill}>
              <Text style={[TYPOGRAPHY.labelMd, styles.tabularNums, { color: colors.onPrimaryContainer }]}>
                {getWhoGradeLabel(audiometry.whoGrade, lang)}
              </Text>
            </View>
          ) : (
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
            <View style={styles.sectionRow}>
              <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                {t('screening.audiogramTitle')}
              </Text>
              <View style={styles.switchRow}>
                <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                  {t('screening.speechZone')}
                </Text>
                <Switch
                  value={showSpeechBanana}
                  onValueChange={setShowSpeechBanana}
                  trackColor={{ false: colors.outlineVariant, true: colors.primary }}
                />
              </View>
            </View>

            <AudiogramChart
              leftThresholds={audiometry.leftThresholds}
              rightThresholds={audiometry.rightThresholds}
              leftNoResponse={audiometry.leftNoResponse}
              rightNoResponse={audiometry.rightNoResponse}
              showSpeechBanana={showSpeechBanana}
            />
          </Card>
        )}

        {/* Per-Ear PTA4 & Quality Metadata */}
        {isAudiometry && !hasRedFlags && (
          <Card style={{ gap: 12 }}>
            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
              {t('screening.earBreakdownTitle')}
            </Text>

            <View style={styles.earRow}>
              <View style={styles.earBox}>
                <Text style={[TYPOGRAPHY.labelSm, { color: colors.earLeft }]}>
                  {t('screening.leftEar')}
                </Text>
                <Text style={[TYPOGRAPHY.headlineSm, styles.tabularNums, { color: colors.onSurface }]}>
                  {audiometry.leftPta4} dB HL
                </Text>
              </View>
              <View style={styles.earBox}>
                <Text style={[TYPOGRAPHY.labelSm, { color: colors.earRight }]}>
                  {t('screening.rightEar')}
                </Text>
                <Text style={[TYPOGRAPHY.headlineSm, styles.tabularNums, { color: colors.onSurface }]}>
                  {audiometry.rightPta4} dB HL
                </Text>
              </View>
            </View>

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

        {/* Actions */}
        <View style={{ gap: 12, marginTop: SPACING.xs }}>
          {!isPass && (
            <Button
              label={t('screening.bookReferral')}
              onPress={handleBookAudiologist}
              icon="calendar_month"
            />
          )}

          {isAudiometry && (
            <Button
              variant={isPass ? 'primary' : 'secondary'}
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
      backgroundColor: colors.surface,
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderRadius: RADIUS.full,
      borderWidth: 1,
      borderColor: colors.outline,
      marginTop: 4,
    },
    sectionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    earRow: {
      flexDirection: 'row',
      gap: 12,
    },
    earBox: {
      flex: 1,
      backgroundColor: colors.surfaceVariant,
      borderRadius: RADIUS.md,
      padding: 12,
      gap: 4,
    },
    metaStrip: {
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
      paddingTop: 10,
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
