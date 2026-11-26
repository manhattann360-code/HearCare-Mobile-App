import React from 'react';
import { Image, Linking, StyleSheet, Text, View } from 'react-native';
import type { ArticleBlock, TextRun } from '@/api/types';
import { COLORS, FONT, RADIUS, SPACING, TYPOGRAPHY } from '@/theme/tokens';
import { AppIcon } from './AppIcon';

function InlineRuns({
  runs,
  scale = 1,
  color = COLORS.onSurface,
}: {
  runs: TextRun[];
  scale?: number;
  color?: string;
}) {
  return (
    <Text style={[TYPOGRAPHY.bodyLg, { fontSize: 16 * scale, lineHeight: 25 * scale, color }]}>
      {runs.map((r, i) => (
        <Text
          key={i}
          onPress={r.href ? () => void Linking.openURL(r.href!) : undefined}
          style={[
            r.bold && { fontFamily: FONT.bold },
            r.italic && { fontStyle: 'italic' },
            r.href && { color: COLORS.primary, textDecorationLine: 'underline' },
          ]}
        >
          {r.text}
        </Text>
      ))}
    </Text>
  );
}

export function BlockRenderer({ blocks, scale = 1 }: { blocks: ArticleBlock[]; scale?: number }) {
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
                    color: COLORS.onBackground,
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
                        { color: COLORS.primary, fontSize: 16 * scale, width: 22 },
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
                  accessibilityLabel={b.caption ?? 'Article illustration'}
                />
                {!!b.caption && (
                  <Text style={[TYPOGRAPHY.labelSm, { color: COLORS.onSurfaceVariant }]}>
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
                    <AppIcon name="info" size={20} color={COLORS.primary} />
                    <Text
                      style={[
                        TYPOGRAPHY.titleMd,
                        { color: COLORS.onSurface, fontSize: 17 * scale, flex: 1 },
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

const styles = StyleSheet.create({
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
    borderColor: COLORS.outline,
    backgroundColor: COLORS.surfaceVariant,
  },
  callout: {
    backgroundColor: COLORS.primaryContainer,
    borderWidth: 1,
    borderColor: COLORS.outline,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
    borderRadius: RADIUS.default,
    padding: SPACING.lg,
    gap: 10,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.outlineVariant,
    marginVertical: 4,
  },
});
