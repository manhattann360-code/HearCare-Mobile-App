import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { TopBar } from '@/components/TopBar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { AppIcon } from '@/components/AppIcon';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '@/theme/tokens';

export default function ScreeningLandingScreen() {
  const router = useRouter();
  const { t } = useTranslation();

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: COLORS.background }}>
      <TopBar title={t('screening.title')} />
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Header Hero */}
        <View style={styles.heroBox}>
          <View style={styles.iconCircle}>
            <AppIcon name="hearing" size={36} color={COLORS.primary} />
          </View>
          <Text style={[TYPOGRAPHY.headlineMd, { color: COLORS.onBackground, textAlign: 'center' }]}>
            {t('screening.title')}
          </Text>
          <Text style={[TYPOGRAPHY.bodyLg, { color: COLORS.onSurfaceVariant, textAlign: 'center' }]}>
            {t('screening.subtitle')}
          </Text>
        </View>

        {/* Clinical Disclaimer Box (Mandatory Medical Notice) */}
        <Card soft style={styles.disclaimerCard}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <AppIcon name="warning" size={24} color={COLORS.primary} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[TYPOGRAPHY.labelMd, { color: COLORS.onPrimaryContainer }]}>
                {t('screening.disclaimerBoxTitle')}
              </Text>
              <Text style={[TYPOGRAPHY.bodyMd, { color: COLORS.onSurface, lineHeight: 20 }]}>
                {t('screening.disclaimerNotice')}
              </Text>
            </View>
          </View>
        </Card>

        {/* 3 Step Roadmap */}
        <Card style={{ gap: 14 }}>
          <Text style={[TYPOGRAPHY.titleMd, { color: COLORS.onSurface }]}>
            {t('screening.readyTitle')}
          </Text>

          <View style={styles.stepRow}>
            <View style={styles.stepNum}>
              <Text style={styles.stepNumText}>1</Text>
            </View>
            <Text style={[TYPOGRAPHY.bodyMd, { color: COLORS.onSurfaceVariant, flex: 1 }]}>
              {t('screening.ready1')}
            </Text>
          </View>

          <View style={styles.stepRow}>
            <View style={styles.stepNum}>
              <Text style={styles.stepNumText}>2</Text>
            </View>
            <Text style={[TYPOGRAPHY.bodyMd, { color: COLORS.onSurfaceVariant, flex: 1 }]}>
              {t('screening.ready2')}
            </Text>
          </View>

          <View style={styles.stepRow}>
            <View style={styles.stepNum}>
              <Text style={styles.stepNumText}>3</Text>
            </View>
            <Text style={[TYPOGRAPHY.bodyMd, { color: COLORS.onSurfaceVariant, flex: 1 }]}>
              {t('screening.ready3')}
            </Text>
          </View>
        </Card>

        {/* CTA */}
        <View style={{ marginTop: SPACING.md }}>
          <Button
            label={t('screening.startBtn')}
            onPress={() => router.push('/screening/questions')}
            icon="arrow_forward"
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: SPACING.lg,
    gap: SPACING.lg,
  },
  heroBox: {
    alignItems: 'center',
    gap: 10,
    marginTop: SPACING.sm,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disclaimerCard: {
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stepNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: {
    ...TYPOGRAPHY.labelMd,
    color: COLORS.onSurface,
  },
});
