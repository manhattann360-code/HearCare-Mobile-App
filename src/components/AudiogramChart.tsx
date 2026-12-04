import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Line,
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
  compact?: boolean;
}

const DB_TICKS = [-10, 25, 40, 55, 70, 90, 110];
const DB_MIN = -10;
const DB_MAX = 110;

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
  compact = false,
}: AudiogramChartProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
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

  const rightPoly = AUDIOGRAM_FREQUENCIES.map(
    (hz) => `${xForHz(hz)},${yForDb(rightThresholds[hz] ?? 20)}`,
  ).join(' ');

  const leftPoly = AUDIOGRAM_FREQUENCIES.map(
    (hz) => `${xForHz(hz)},${yForDb(leftThresholds[hz] ?? 20)}`,
  ).join(' ');

  return (
    <View style={styles.container}>
      <Svg width="100%" viewBox={`0 0 ${width} ${height}`}>
        {/* Calibrated Hearing Severity Background Bands */}
        <Rect
          x={padLeft}
          y={yForDb(DB_MIN)}
          width={plotW}
          height={yForDb(25) - yForDb(DB_MIN)}
          fill={colors.bandNormal}
          fillOpacity={0.65}
        />
        <Rect
          x={padLeft}
          y={yForDb(25)}
          width={plotW}
          height={yForDb(40) - yForDb(25)}
          fill={colors.bandMild}
          fillOpacity={0.7}
        />
        <Rect
          x={padLeft}
          y={yForDb(40)}
          width={plotW}
          height={yForDb(55) - yForDb(40)}
          fill={colors.bandModerate}
          fillOpacity={0.55}
        />
        <Rect
          x={padLeft}
          y={yForDb(55)}
          width={plotW}
          height={yForDb(70) - yForDb(55)}
          fill={colors.bandModeratelySevere}
          fillOpacity={0.6}
        />
        <Rect
          x={padLeft}
          y={yForDb(70)}
          width={plotW}
          height={yForDb(90) - yForDb(70)}
          fill={colors.bandSevere}
          fillOpacity={0.55}
        />
        <Rect
          x={padLeft}
          y={yForDb(90)}
          width={plotW}
          height={yForDb(DB_MAX) - yForDb(90)}
          fill={colors.bandProfound}
          fillOpacity={0.6}
        />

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
                stroke={db === 25 ? colors.success : gridStroke}
                strokeWidth={db === 25 ? 1.2 : 1}
                strokeDasharray={db === 25 ? '4 3' : undefined}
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
