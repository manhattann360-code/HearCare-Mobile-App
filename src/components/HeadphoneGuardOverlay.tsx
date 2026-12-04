import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '@/components/AppIcon';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import {
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';

interface HeadphoneGuardOverlayProps {
  visible: boolean;
  onRefresh: () => void;
  onExit: () => void;
}

export function HeadphoneGuardOverlay({
  visible,
  onRefresh,
  onExit,
}: HeadphoneGuardOverlayProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  if (!visible) return null;

  return (
    <View style={[styles.backdrop, { backgroundColor: colors.backdrop }]}>
      <Card style={styles.card}>
        <View style={[styles.iconCircle, { backgroundColor: colors.errorContainer }]}>
          <AppIcon name="headphones" size={28} color={colors.error} />
        </View>
        <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onSurface, textAlign: 'center' }]}>
          {t('screening.hpDisconnectedTitle')}
        </Text>
        <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
          {t('screening.hpGuardReconnectHint')}
        </Text>
        <View style={styles.actions}>
          <Button
            label={t('screening.hpCheckConnection')}
            onPress={onRefresh}
            icon="refresh"
          />
          <Button
            variant="ghost"
            label={t('common.close')}
            onPress={onExit}
          />
        </View>
      </Card>
    </View>
  );
}

const createStyles = (_colors: ThemeColors) =>
  StyleSheet.create({
    backdrop: {
      ...StyleSheet.absoluteFillObject,
      justifyContent: 'center',
      alignItems: 'center',
      padding: SPACING.xl,
      zIndex: 40,
    },
    card: {
      width: '100%',
      maxWidth: 360,
      alignItems: 'center',
      gap: SPACING.md,
      padding: SPACING.xl,
    },
    iconCircle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      alignItems: 'center',
      justifyContent: 'center',
    },
    actions: {
      width: '100%',
      gap: SPACING.sm,
      marginTop: SPACING.xs,
    },
  });
