import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';
import { AppIcon } from './AppIcon';
import { Button } from './Button';
import { Card } from './Card';

export function Avatar({
  uri,
  initials,
  size = 56,
}: {
  uri?: string | null;
  initials: string;
  size?: number;
}) {
  const { colors } = useTheme();

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 1,
          borderColor: colors.outlineVariant,
          backgroundColor: colors.primaryContainer,
        }}
      />
    );
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.primaryContainer,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={[TYPOGRAPHY.titleMd, { color: colors.primary, fontSize: Math.max(14, size * 0.34) }]}>
        {initials || 'HC'}
      </Text>
    </View>
  );
}

export function OfflineBanner({ visible }: { visible: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  if (!visible) return null;
  return (
    <View style={styles.offlineBar} accessibilityRole="alert">
      <AppIcon name="wifi_off" size={18} color={colors.onWarningContainer} />
      <Text style={[TYPOGRAPHY.labelMd, { color: colors.onWarningContainer }]}>
        {t('common.offlineBanner')}
      </Text>
    </View>
  );
}

export function EmptyState({
  icon = 'info',
  title,
  body,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
  centered,
}: {
  centered?: boolean;
  icon?: string;
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const card = (
    <Card style={styles.stateCard}>
      <View style={styles.iconCircle}>
        <AppIcon name={icon} size={36} color={colors.primary} />
      </View>
      <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onSurface, textAlign: 'center' }]}>
        {title}
      </Text>
      {!!body && (
        <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
          {body}
        </Text>
      )}
      {actionLabel && onAction && (
        <Button label={actionLabel} onPress={onAction} style={{ width: '100%', marginTop: 8 }} />
      )}
      {secondaryLabel && onSecondary && (
        <Button
          label={secondaryLabel}
          variant="outline"
          onPress={onSecondary}
          style={{ width: '100%' }}
        />
      )}
    </Card>
  );

  // `centered` vertically centres the card in the free space of its parent.
  return centered ? <View style={{ flex: 1, justifyContent: 'center' }}>{card}</View> : card;
}

export function ErrorState({
  title,
  message,
  onRetry,
  code,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
  code?: string;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <Card style={styles.stateCard}>
      <View style={[styles.iconCircle, { backgroundColor: colors.errorContainer }]}>
        <AppIcon name="cloud_off" size={34} color={colors.error} />
      </View>
      <Text style={[TYPOGRAPHY.headlineSm, { color: colors.onSurface, textAlign: 'center' }]}>
        {title || t('common.errorTitle')}
      </Text>
      <Text style={[TYPOGRAPHY.bodyMd, { color: colors.onSurfaceVariant, textAlign: 'center' }]}>
        {message || t('common.errorBody')}
      </Text>
      {!!code && (
        <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
          {t('common.errorCode', { code })}
        </Text>
      )}
      {onRetry && (
        <Button label={t('common.tryAgain')} onPress={onRetry} style={{ width: '100%', marginTop: 8 }} />
      )}
    </Card>
  );
}

export function SkeletonList({ count = 3 }: { count?: number }) {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={{ gap: 12 }}>
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i} style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <View style={styles.skelCircle} />
            <View style={{ flex: 1, gap: 8 }}>
              <View style={[styles.skelLine, { width: '68%' }]} />
              <View style={[styles.skelLine, { width: '48%', height: 12 }]} />
            </View>
          </View>
          <View style={[styles.skelLine, { width: '90%', height: 12 }]} />
          <View style={[styles.skelLine, { width: '100%', height: 48, borderRadius: RADIUS.default }]} />
        </Card>
      ))}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    offlineBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.warningContainer,
      borderBottomWidth: 1,
      borderBottomColor: colors.warning,
      paddingVertical: 8,
      paddingHorizontal: SPACING.page,
    },
    stateCard: {
      alignItems: 'center',
      gap: 12,
      paddingVertical: 28,
    },
    iconCircle: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: colors.primaryContainer,
      alignItems: 'center',
      justifyContent: 'center',
    },
    skelCircle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.surfaceVariant,
    },
    skelLine: {
      height: 16,
      borderRadius: 8,
      backgroundColor: colors.surfaceVariant,
    },
  });
