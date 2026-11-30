import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '@/components/AppIcon';
import { Button } from '@/components/Button';
import {
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

export default function MaintenanceScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { message } = useLocalSearchParams<{ message?: string }>();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.iconCircle}>
        <AppIcon name="info" size={44} color={colors.primary} />
      </View>
      <Text style={[TYPOGRAPHY.headlineLg, { color: colors.onBackground, textAlign: 'center' }]}>
        HearCare Tanzania
      </Text>
      <Text style={[TYPOGRAPHY.bodyLg, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
        {message || t('common.maintenanceBody')}
      </Text>
      <Button
        label={t('common.tryAgain')}
        onPress={() => router.replace('/')}
        style={{ width: '100%' }}
      />
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
      padding: SPACING.xl,
      gap: 16,
    },
    iconCircle: {
      width: 88,
      height: 88,
      borderRadius: 44,
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
