import React from 'react';
import { Image, Linking, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { ArticleBlock, TextRun } from '@/api/types';
import {
  FONT,
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';
import { AppIcon } from './AppIcon';

function InlineRuns({
  runs,
  scale = 1,
  color,
}: {
  runs: TextRun[];
  scale?: number;
  color?: string;
}) {
  const { colors } = useTheme();
  const resolvedColor = color ?? colors.onSurface;

  return (
    <Text style={[TYPOGRAPHY.bodyLg, { fontSize: 16 * scale, lineHeight: 25 * scale, color: resolvedColor }]}>
      {runs.map((r, i) => (
        <Text
          key={i}
          onPress={r.href ? () => void Linking.openURL(r.href!) : undefined}
          style={[
            r.bold && { fontFamily: FONT.bold, fontWeight: '700' },
            r.italic && { fontStyle: 'italic' },
            r.href && { color: colors.primary, textDecorationLine: 'underline' },
          ]}
        >
          {r.text}
        </Text>
      ))}
    </Text>
  );
}

export function BlockRenderer({ blocks, scale = 1 }: { blocks: ArticleBlock[]; scale?: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={{ gap: 16 }}>
      {blocks.map((b, idx) => {
        switch (b.type) {
          case 'heading':
            return (
              <Text
                key={idx}
                accessibilityRole="header"
                style={[
                  b.level === 2 ? TYPOGRAPHY.headlineSm : TYPOGRAPHY.titleMd,
                  {
                    fontSize: (b.level === 2 ? 20 : 17) * scale,
                    lineHeight: (b.level === 2 ? 27 : 24) * scale,
                    color: colors.onBackground,
                    marginTop: 6,
                  },
                ]}
              >
                {b.runs.map((r) => r.text).join('')}
              </Text>
            );
          case 'paragraph':
            return <InlineRuns key={idx} runs={b.runs} scale={scale} />;
          case 'list':
            return (
              <View key={idx} style={{ gap: 10 }}>
                {b.items.map((itemRuns, i) => (
                  <View key={i} style={styles.listRow}>
                    <Text
                      style={[
                        TYPOGRAPHY.labelLg,
                        { color: colors.primary, fontSize: 16 * scale, width: 22 },
                      ]}
                    >
                      {b.ordered ? `${i + 1}.` : '•'}
                    </Text>
                    <View style={{ flex: 1 }}>
                      <InlineRuns runs={itemRuns} scale={scale} />
                    </View>
                  </View>
                ))}
              </View>
            );
          case 'image':
            return (
              <View key={idx} style={{ gap: 6 }}>
                <Image
                  source={{ uri: b.url }}
                  style={styles.img}
                  resizeMode="cover"
                  accessibilityLabel={b.caption ?? t('learn.articleIllustration')}
                />
                {!!b.caption && (
                  <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
                    {b.caption}
                  </Text>
                )}
              </View>
            );
          case 'callout':
            return (
              <View key={idx} style={styles.callout}>
                {!!b.title && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <AppIcon name="info" size={20} color={colors.primary} />
                    <Text
                      style={[
                        TYPOGRAPHY.titleMd,
                        { color: colors.onSurface, fontSize: 17 * scale, flex: 1 },
                      ]}
                    >
                      {b.title}
                    </Text>
                  </View>
                )}
                <BlockRenderer blocks={b.blocks} scale={scale} />
              </View>
            );
          case 'divider':
            return <View key={idx} style={styles.divider} />;
          default:
            return null;
        }
      })}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    listRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 6,
    },
    img: {
      width: '100%',
      height: 200,
      borderRadius: RADIUS.default,
      borderWidth: 1,
      borderColor: colors.outline,
      backgroundColor: colors.surfaceVariant,
    },
    callout: {
      backgroundColor: colors.primaryContainer,
      borderWidth: 1,
      borderColor: colors.outline,
      borderLeftWidth: 4,
      borderLeftColor: colors.primary,
      borderRadius: RADIUS.default,
      padding: SPACING.lg,
      gap: 10,
    },
    divider: {
      height: 1,
      backgroundColor: colors.outlineVariant,
      marginVertical: 4,
    },
  });
