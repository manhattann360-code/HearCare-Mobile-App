import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { TopBar } from '@/components/TopBar';
import { Card } from '@/components/Card';
import { Button } from '@/components/Button';
import { AppIcon } from '@/components/AppIcon';
import { NeedHelpButton } from '@/components/NeedHelpSheet';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

const UPCOMING_FEATURES = [
  {
    icon: 'monitoring',
    titleKey: 'hearingAid.featureMonitorTitle',
    descKey: 'hearingAid.featureMonitorDesc',
  },
  {
    icon: 'build',
    titleKey: 'hearingAid.featureTroubleshootTitle',
    descKey: 'hearingAid.featureTroubleshootDesc',
  },
  {
    icon: 'battery_charging_full',
    titleKey: 'hearingAid.featureBatteryTitle',
    descKey: 'hearingAid.featureBatteryDesc',
  },
  {
    icon: 'notifications_active',
    titleKey: 'hearingAid.featureRemindersTitle',
    descKey: 'hearingAid.featureRemindersDesc',
  },
  {
    icon: 'description',
    titleKey: 'hearingAid.featureDetailsTitle',
    descKey: 'hearingAid.featureDetailsDesc',
  },
] as const;

export default function HearingAidScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors, cardShadow } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('followUp.hearingAidCheckTitle')} right={<NeedHelpButton compact />} />

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {/* Coming Soon Hero Card */}
        <Card style={[styles.heroCard, cardShadow]}>
          <View style={styles.heroTopRow}>
            <View style={styles.heroIconBox}>
              <AppIcon name="hearing_aid" size={28} color={colors.primary} />
            </View>
            <View style={styles.comingSoonBadge}>
              <AppIcon name="schedule" size={14} color={colors.onPrimaryContainer} />
              <Text style={[TYPOGRAPHY.labelSm, { color: colors.onPrimaryContainer }]}>
                {t('hearingAid.comingSoonBadge')}
              </Text>
            </View>
          </View>

          <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onSurface }]}>
            {t('hearingAid.heroTitle')}
          </Text>
          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, lineHeight: 22 }]}>
            {t('hearingAid.heroDesc')}
          </Text>
        </Card>

        {/* What Is Coming Feature Preview List */}
        <View style={{ gap: SPACING.sm }}>
          <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
            {t('hearingAid.featuresHeading')}
          </Text>

          <Card style={{ paddingVertical: 4 }}>
            {UPCOMING_FEATURES.map((feat, idx) => (
              <View
                key={feat.titleKey}
                style={[styles.featureRow, idx > 0 && styles.dividerTop]}
              >
                <View style={styles.featureIconBox}>
                  <AppIcon name={feat.icon} size={22} color={colors.primary} />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface, fontSize: 16 }]}>
                    {t(feat.titleKey)}
                  </Text>
                  <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, fontSize: 13 }]}>
                    {t(feat.descKey)}
                  </Text>
                </View>
              </View>
            ))}
          </Card>
        </View>

        {/* Immediate help CTA */}
        <Card soft style={{ gap: SPACING.sm }}>
          <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
            {t('hearingAid.needHelpNow')}
          </Text>
          <Button
            label={t('home.bookAudiologist')}
            icon="calendar_month"
            onPress={() => router.push('/(tabs)/doctors')}
          />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      padding: SPACING.page,
      gap: SPACING.lg,
      paddingBottom: SPACING.xxl,
    },
    heroCard: {
      gap: SPACING.sm,
      padding: SPACING.lg,
    },
    heroTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.sm,
      marginBottom: 4,
    },
    heroIconBox: {
      width: 52,
      height: 52,
      borderRadius: RADIUS.lg,
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
    },
    comingSoonBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: RADIUS.full,
      backgroundColor: colors.primaryContainer,
    },
    featureRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      paddingVertical: 14,
    },
    featureIconBox: {
      width: 40,
      height: 40,
      borderRadius: RADIUS.md,
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 2,
    },
    dividerTop: {
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
    },
  });
