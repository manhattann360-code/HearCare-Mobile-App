import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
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

export default function SpecialistSuccessScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { name, title, facilityName, contactPhone } = useLocalSearchParams<{
    name?: string;
    title?: string;
    facilityName?: string;
    contactPhone?: string;
  }>();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.checkCircle}>
            <AppIcon name="check_circle" size={48} color={colors.success} />
          </View>
          <Text style={[TYPOGRAPHY.headlineLg, { color: colors.onBackground, textAlign: 'center' }]}>
            {t('specialist.successTitle')}
          </Text>
          <Text style={[TYPOGRAPHY.bodyLg, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
            {t('specialist.successBody')}
          </Text>
        </View>

        <Card style={{ gap: 10 }}>
          <Text style={[TYPOGRAPHY.labelMd, { color: colors.primary }]}>
            {t('specialist.successSummary')}
          </Text>
          {!!name && (
            <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
              {name} {title ? `· ${title}` : ''}
            </Text>
          )}
          {!!facilityName && (
            <View style={styles.infoRow}>
              <AppIcon name="local_hospital" size={18} color={colors.primary} />
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface, flex: 1 }]}>
                {facilityName}
              </Text>
            </View>
          )}
          {!!contactPhone && (
            <View style={styles.infoRow}>
              <AppIcon name="call" size={18} color={colors.primary} />
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface, flex: 1 }]}>
                {contactPhone}
              </Text>
            </View>
          )}
        </Card>

        <Card soft style={{ gap: 12 }}>
          <Text style={[TYPOGRAPHY.titleMd, { color: colors.onSurface }]}>
            {t('specialist.nextStepsTitle')}
          </Text>
          {[
            t('specialist.nextStep1'),
            t('specialist.nextStep2'),
            t('specialist.nextStep3'),
          ].map((stepText, idx) => (
            <View key={idx} style={styles.stepRow}>
              <View style={styles.stepNum}>
                <Text style={[TYPOGRAPHY.labelMd, { color: colors.onPrimary }]}>{idx + 1}</Text>
              </View>
              <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurface, flex: 1 }]}>
                {stepText}
              </Text>
            </View>
          ))}
        </Card>

        <View style={{ marginTop: 'auto', paddingTop: 12, gap: 10 }}>
          <Button
            label={t('specialistPortal.viewApplicationStatus')}
            onPress={() => router.replace('/specialist/status')}
          />
          <Button
            variant="outline"
            label={t('specialist.backHome')}
            onPress={() => router.replace('/(tabs)')}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      flexGrow: 1,
      padding: SPACING.page,
      gap: 20,
    },
    hero: {
      alignItems: 'center',
      gap: 10,
      paddingTop: 24,
    },
    checkCircle: {
      width: 84,
      height: 84,
      borderRadius: 42,
      backgroundColor: colors.successContainer,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    infoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    stepRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
    },
    stepNum: {
      width: 28,
      height: 28,
      borderRadius: RADIUS.full,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 2,
    },
  });
