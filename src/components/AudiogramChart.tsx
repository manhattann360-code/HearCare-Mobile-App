import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Line,
  Polygon,
  Polyline,
  Rect,
  Text as SvgText,
} from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import {
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '@/theme/tokens';
import {
  AUDIOGRAM_FREQUENCIES,
  type EarThresholds,
  type NoResponseMap,
  type TestFrequency,
} from '@/screening/types';

interface AudiogramChartProps {
  leftThresholds: EarThresholds;
  rightThresholds: EarThresholds;
  leftNoResponse?: NoResponseMap;
  rightNoResponse?: NoResponseMap;
  showSpeechBanana?: boolean;
  compact?: boolean;
}

const DB_TICKS = [0, 20, 40, 60, 80, 100];
const DB_MIN = -10;
const DB_MAX = 100;

const FREQ_LABELS: Record<TestFrequency, string> = {
  125: '125',
  250: '250',
  500: '500',
  1000: '1k',
  2000: '2k',
  4000: '4k',
  6000: '6k',
  8000: '8k',
};

export function AudiogramChart({
  leftThresholds,
  rightThresholds,
  leftNoResponse = {},
  rightNoResponse = {},
  showSpeechBanana = true,
  compact = false,
}: AudiogramChartProps) {
  const { t } = useTranslation();
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);

  const rightColor = colors.earRight;
  const leftColor = colors.earLeft;

  const width = 336;
  const height = compact ? 186 : 244;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  // Map 125..8000 Hz on logarithmic scale for clinical accuracy
  const minLog = Math.log2(125);
  const maxLog = Math.log2(8000);
  const xForHz = (hz: number) =>
    padLeft + ((Math.log2(hz) - minLog) / (maxLog - minLog)) * plotW;

  const yForDb = (db: number) => {
    const clamped = Math.max(DB_MIN, Math.min(DB_MAX, db));
    return padTop + ((clamped - DB_MIN) / (DB_MAX - DB_MIN)) * plotH;
  };

  const gridStroke = colors.outlineVariant;
  const axisText = colors.onSurfaceVariant;

  // Speech banana polygon points (250..4000 Hz, ~20..55 dB HL)
  const speechBananaPoints = [
    `${xForHz(250)},${yForDb(22)}`,
    `${xForHz(500)},${yForDb(18)}`,
    `${xForHz(1000)},${yForDb(20)}`,
    `${xForHz(2000)},${yForDb(22)}`,
    `${xForHz(4000)},${yForDb(28)}`,
    `${xForHz(4000)},${yForDb(54)}`,
    `${xForHz(2000)},${yForDb(55)}`,
    `${xForHz(1000)},${yForDb(52)}`,
    `${xForHz(500)},${yForDb(48)}`,
    `${xForHz(250)},${yForDb(44)}`,
  ].join(' ');

  const rightPoly = AUDIOGRAM_FREQUENCIES.map(
    (hz) => `${xForHz(hz)},${yForDb(rightThresholds[hz] ?? 20)}`,
  ).join(' ');

  const leftPoly = AUDIOGRAM_FREQUENCIES.map(
    (hz) => `${xForHz(hz)},${yForDb(leftThresholds[hz] ?? 20)}`,
  ).join(' ');

  return (
    <View style={styles.container}>
      <Svg width="100%" viewBox={`0 0 ${width} ${height}`}>
        {/* WHO Hearing Severity Background Bands */}
        <Rect
          x={padLeft}
          y={yForDb(DB_MIN)}
          width={plotW}
          height={yForDb(20) - yForDb(DB_MIN)}
          fill={colors.bandNormal}
          fillOpacity={0.65}
        />
        <Rect
          x={padLeft}
          y={yForDb(20)}
          width={plotW}
          height={yForDb(35) - yForDb(20)}
          fill={colors.bandMild}
          fillOpacity={0.7}
        />
        <Rect
          x={padLeft}
          y={yForDb(35)}
          width={plotW}
          height={yForDb(65) - yForDb(35)}
          fill={colors.bandModerate}
          fillOpacity={0.55}
        />
        <Rect
          x={padLeft}
          y={yForDb(65)}
          width={plotW}
          height={yForDb(DB_MAX) - yForDb(65)}
          fill={colors.bandSevere}
          fillOpacity={0.55}
        />

        {/* Speech Banana Overlay */}
        {showSpeechBanana && (
          <Polygon
            points={speechBananaPoints}
            fill={colors.primary}
            fillOpacity={isDark ? 0.16 : 0.11}
            stroke={colors.primary}
            strokeOpacity={0.28}
            strokeWidth={1}
          />
        )}

        {/* Horizontal dB Grid Lines & Labels */}
        {DB_TICKS.map((db) => {
          const y = yForDb(db);
          return (
            <React.Fragment key={db}>
              <Line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke={db === 20 ? colors.success : gridStroke}
                strokeWidth={db === 20 ? 1.2 : 1}
                strokeDasharray={db === 20 ? '4 3' : undefined}
              />
              <SvgText
                x={padLeft - 6}
                y={y + 3.5}
                fontSize={10}
                fill={axisText}
                textAnchor="end"
              >
                {db}
              </SvgText>
            </React.Fragment>
          );
        })}

        {/* Vertical Frequency Grid Lines & Labels */}
        {AUDIOGRAM_FREQUENCIES.map((hz) => {
          const x = xForHz(hz);
          return (
            <React.Fragment key={hz}>
              <Line
                x1={x}
                y1={padTop}
                x2={x}
                y2={height - padBottom}
                stroke={gridStroke}
                strokeWidth={1}
              />
              <SvgText
                x={x}
                y={height - 10}
                fontSize={10}
                fill={axisText}
                textAnchor="middle"
              >
                {FREQ_LABELS[hz]}
              </SvgText>
            </React.Fragment>
          );
        })}

        {/* Axis Unit Labels */}
        <SvgText x={4} y={12} fontSize={9} fill={axisText}>
          dB HL
        </SvgText>
        <SvgText x={width - padRight} y={12} fontSize={9} fill={axisText} textAnchor="end">
          Hz
        </SvgText>

        {/* Left Ear Dashed Line */}
        <Polyline
          points={leftPoly}
          fill="none"
          stroke={leftColor}
          strokeWidth={2}
          strokeDasharray="5 3"
        />

        {/* Right Ear Solid Line */}
        <Polyline
          points={rightPoly}
          fill="none"
          stroke={rightColor}
          strokeWidth={2}
        />

        {/* Right Ear O Symbols */}
        {AUDIOGRAM_FREQUENCIES.map((hz) => {
          const x = xForHz(hz);
          const y = yForDb(rightThresholds[hz] ?? 20);
          const nr = rightNoResponse[hz];
          return (
            <React.Fragment key={`r-${hz}`}>
              <Circle
                cx={x}
                cy={y}
                r={compact ? 3.8 : 4.6}
                fill={colors.surface}
                stroke={rightColor}
                strokeWidth={2}
              />
              {nr && (
                <Line
                  x1={x}
                  y1={y + 5}
                  x2={x - 3}
                  y2={y + 10}
                  stroke={rightColor}
                  strokeWidth={1.6}
                />
              )}
            </React.Fragment>
          );
        })}

        {/* Left Ear X Symbols */}
        {AUDIOGRAM_FREQUENCIES.map((hz) => {
          const x = xForHz(hz);
          const y = yForDb(leftThresholds[hz] ?? 20);
          const d = compact ? 3.5 : 4.2;
          return (
            <React.Fragment key={`l-${hz}`}>
              <Line
                x1={x - d}
                y1={y - d}
                x2={x + d}
                y2={y + d}
                stroke={leftColor}
                strokeWidth={2.1}
                strokeLinecap="round"
              />
              <Line
                x1={x - d}
                y1={y + d}
                x2={x + d}
                y2={y - d}
                stroke={leftColor}
                strokeWidth={2.1}
                strokeLinecap="round"
              />
            </React.Fragment>
          );
        })}
      </Svg>

      {/* Legend */}
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.symbolCircle, { borderColor: rightColor }]} />
          <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurface }]}>
            {t('screening.rightEar')} (O)
          </Text>
        </View>
        <View style={styles.legendItem}>
          <Text style={[TYPOGRAPHY.labelMd, { color: leftColor }]}>X</Text>
          <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurface }]}>
            {t('screening.leftEar')} (X)
          </Text>
        </View>
        {showSpeechBanana && !compact && (
          <View style={styles.legendItem}>
            <View
              style={[
                styles.bananaSwatch,
                { backgroundColor: colors.primaryContainer, borderColor: colors.primary },
              ]}
            />
            <Text style={[TYPOGRAPHY.labelSm, { color: colors.onSurfaceVariant }]}>
              {t('screening.speechZone')}
            </Text>
          </View>
        )}
      </View>

      {/* Accessible Numeric Thresholds Table (Full Mode) */}
      {!compact && (
        <View style={styles.table}>
          <View style={[styles.tableRow, styles.tableHeader]}>
            <Text style={[styles.cellLabel, styles.tableHeadText]}>Hz</Text>
            {AUDIOGRAM_FREQUENCIES.map((hz) => (
              <Text key={hz} style={[styles.cellVal, styles.tableHeadText, styles.tabularNums]}>
                {FREQ_LABELS[hz]}
              </Text>
            ))}
          </View>

          <View style={styles.tableRow}>
            <Text style={[styles.cellLabel, { color: leftColor }]}>L</Text>
            {AUDIOGRAM_FREQUENCIES.map((hz) => (
              <Text key={hz} style={[styles.cellVal, styles.tabularNums, { color: colors.onSurface }]}>
                {leftNoResponse[hz] ? '>85' : leftThresholds[hz] ?? '-'}
              </Text>
            ))}
          </View>

          <View style={styles.tableRow}>
            <Text style={[styles.cellLabel, { color: rightColor }]}>R</Text>
            {AUDIOGRAM_FREQUENCIES.map((hz) => (
              <Text key={hz} style={[styles.cellVal, styles.tabularNums, { color: colors.onSurface }]}>
                {rightNoResponse[hz] ? '>85' : rightThresholds[hz] ?? '-'}
              </Text>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      gap: SPACING.sm,
    },
    legendRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: SPACING.lg,
      flexWrap: 'wrap',
    },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    symbolCircle: {
      width: 11,
      height: 11,
      borderRadius: 6,
      borderWidth: 2,
      backgroundColor: colors.surface,
    },
    bananaSwatch: {
      width: 14,
      height: 10,
      borderRadius: 3,
      borderWidth: 1,
    },
    table: {
      marginTop: SPACING.xs,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.outlineVariant,
      overflow: 'hidden',
    },
    tableRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 6,
      paddingHorizontal: 8,
      borderTopWidth: 1,
      borderTopColor: colors.outlineVariant,
    },
    tableHeader: {
      borderTopWidth: 0,
      backgroundColor: colors.surfaceVariant,
    },
    tableHeadText: {
      ...TYPOGRAPHY.labelSm,
      fontSize: 11,
      color: colors.onSurfaceVariant,
    },
    cellLabel: {
      width: 22,
      fontSize: 12,
      fontWeight: '700',
    },
    cellVal: {
      flex: 1,
      textAlign: 'center',
      fontSize: 12,
      fontWeight: '600',
    },
    tabularNums: {
      fontVariant: ['tabular-nums'],
    },
  });
