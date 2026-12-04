import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import type { AppConfig } from '@/api/types';
import { getSupportWhatsappNumber, openWhatsApp } from '@/utils/time';
import { TopBar } from '@/components/TopBar';
import { Card } from '@/components/Card';
import { Button } from '@/components/Button';
import { AppIcon } from '@/components/AppIcon';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function HearingAidScreen() {
  const { t } = useTranslation();
  const { colors, cardShadow } = useTheme();
  const styles = useThemedStyles(createStyles);

  const cfg = useQuery({
    queryKey: ['config'],
    queryFn: () => api.get<AppConfig>('/config'),
  });

  const features = [
    {
      id: 'monitor',
      icon: 'hearing_aid',
      title: t('hearingAid.featureMonitorTitle'),
      desc: t('hearingAid.featureMonitorDesc'),
    },
    {
      id: 'troubleshoot',
      icon: 'build',
      title: t('hearingAid.featureTroubleshootTitle'),
      desc: t('hearingAid.featureTroubleshootDesc'),
    },
    {
      id: 'battery',
      icon: 'battery_charging_full',
      title: t('hearingAid.featureBatteryTitle'),
      desc: t('hearingAid.featureBatteryDesc'),
    },
    {
      id: 'reminders',
      icon: 'notifications_active',
      title: t('hearingAid.featureRemindersTitle'),
      desc: t('hearingAid.featureRemindersDesc'),
    },
    {
      id: 'details',
      icon: 'info',
      title: t('hearingAid.featureDetailsTitle'),
      desc: t('hearingAid.featureDetailsDesc'),
    },
  ];

  const handleTalkToHearCare = () => {
    const phone = getSupportWhatsappNumber(cfg.data?.supportWhatsapp);
    if (!phone) {
      Alert.alert(t('home.talkToHearCare'), t('home.whatsappNotConfigured'));
      return;
    }
    openWhatsApp(phone, t('home.whatsappGreeting'));
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <TopBar title={t('home.myHearingAid')} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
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
          <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
            {t('hearingAid.heroDesc')}
          </Text>
        </Card>

        <View style={{ gap: SPACING.sm }}>
          <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onBackground }]}>
            {t('hearingAid.featuresHeading')}
          </Text>

          <View style={{ gap: SPACING.md }}>
            {features.map((item) => (
              <Card key={item.id} style={[styles.featureCard, cardShadow]}>
                <View style={styles.featureIconBox}>
                  <AppIcon name={item.icon} size={22} color={colors.onPrimaryContainer} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
                    {item.title}
                  </Text>
                  <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant }]}>
                    {item.desc}
                  </Text>
                </View>
              </Card>
            ))}
          </View>
        </View>

        <Card soft style={{ gap: SPACING.sm }}>
          <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
            {t('hearingAid.needHelpNow')}
          </Text>
          <Button
            variant="secondary"
            label={t('hearingAid.talkToTeam')}
            icon="support_agent"
            onPress={handleTalkToHearCare}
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
    featureCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: SPACING.md,
      padding: SPACING.md,
    },
    featureIconBox: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.md,
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
