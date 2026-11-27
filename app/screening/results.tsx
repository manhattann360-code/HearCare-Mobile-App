import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { TopBar } from '@/components/TopBar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { AppIcon } from '@/components/AppIcon';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';
import { useBookingStore } from '@/store/useBookingStore';

export default function ScreeningResultsScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams<{ resultData?: string }>();
  const setFilters = useBookingStore((s) => s.setFilters);

  let resultData: any = {};
  try {
    if (params.resultData) {
      resultData = JSON.parse(params.resultData);
    }
  } catch {
    resultData = {};
  }

  const isPass = resultData.result === 'pass';
  const totalScore = resultData.totalScore ?? 0;
  const maxScore = resultData.maxScore ?? 40;
  const recommendations: string[] = resultData.recommendations ?? [];

  const handleBookAudiologist = () => {
    setFilters({ serviceName: 'Hearing assessment' });
    router.push('/(tabs)/doctors');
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
              size={40}
              color={isPass ? colors.onSuccessContainer : colors.onWarningContainer}
            />
          </View>

          <Text
            style={[
              TYPOGRAPHY.headlineMd,
              { color: isPass ? colors.onSuccessContainer : colors.onWarningContainer, textAlign: 'center' },
            ]}
          >
            {isPass ? t('screening.passTitle') : t('screening.referTitle')}
          </Text>

          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
            {isPass ? t('screening.passDesc') : t('screening.referDesc')}
          </Text>

          {/* Score Badge */}
          <View style={styles.scorePill}>
            <Text style={[TYPOGRAPHY.labelMd, { color: colors.onPrimaryContainer }]}>
              {t('screening.scoreLabel', { score: totalScore, max: maxScore })}
            </Text>
          </View>
        </Card>

        {/* Clinical Disclaimer Reminder */}
        <Card soft style={styles.disclaimerBox}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <AppIcon name="info" size={20} color={colors.primary} />
            <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface, flex: 1, lineHeight: 18, fontSize: 13 }]}>
              {t('screening.disclaimerNotice')}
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

        {/* Primary Action Buttons */}
        <View style={{ gap: 12, marginTop: SPACING.sm }}>
          {!isPass && (
            <Button
              label={t('screening.bookReferral')}
              onPress={handleBookAudiologist}
              icon="calendar_month"
            />
          )}

          <Button
            variant="outline"
            label={t('screening.saveToPassport')}
            onPress={() => router.push('/passport')}
            icon="badge"
          />

          <Button
            variant="ghost"
            label={t('screening.retake')}
            onPress={() => router.replace('/screening/questions')}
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
    },
    heroCard: {
      alignItems: 'center',
      gap: 12,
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
      width: 72,
      height: 72,
      borderRadius: 36,
      alignItems: 'center',
      justifyContent: 'center',
    },
    scorePill: {
      backgroundColor: colors.surface,
      paddingHorizontal: 16,
      paddingVertical: 6,
      borderRadius: RADIUS.full,
      borderWidth: 1,
      borderColor: colors.outline,
      marginTop: 4,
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
  });
