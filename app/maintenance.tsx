import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppIcon } from '@/components/AppIcon';
import { Button } from '@/components/Button';
import { COLORS, SPACING, TYPOGRAPHY } from '@/theme/tokens';

export default function MaintenanceScreen() {
  const router = useRouter();
  const { message } = useLocalSearchParams<{ message?: string }>();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.iconCircle}>
        <AppIcon name="info" size={44} color={COLORS.primary} />
      </View>
      <Text style={[TYPOGRAPHY.headlineLg, { color: COLORS.onBackground, textAlign: 'center' }]}>
        HearCare Tanzania
      </Text>
      <Text style={[TYPOGRAPHY.bodyLg, { color: COLORS.onSurfaceVariant, textAlign: 'center' }]}>
        {message || 'We are improving HearCare. Please try again soon.'}
      </Text>
      <Button
        label="Try again"
        onPress={() => router.replace('/')}
        style={{ width: '100%' }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
    gap: 16,
  },
  iconCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: COLORS.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
