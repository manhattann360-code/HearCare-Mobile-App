import React, { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@/theme/tokens';
import type { Ear } from '@/screening/types';

interface HeadphoneVisualProps {
  activeEar?: Ear | null;
  size?: number;
}

export function HeadphoneVisual({ activeEar = null, size = 210 }: HeadphoneVisualProps) {
  const { colors, isDark } = useTheme();
  const pulseAnim = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    if (!activeEar) {
      pulseAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1100,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.35,
          duration: 1100,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [activeEar, pulseAnim]);

  const shellLight = colors.headphoneShell;
  const shellMid = colors.headphoneShellMid;
  const cushionFill = colors.headphoneCushion;
  const cushionStroke = colors.outline;

  const leftActive = activeEar === 'left';
  const rightActive = activeEar === 'right';
  const leftWaveColor = colors.earLeft;
  const rightWaveColor = colors.earRight;
  const activeColor = leftActive ? leftWaveColor : rightWaveColor;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox="0 0 220 220" fill="none">
        <Defs>
          <LinearGradient id="bandGrad" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={leftActive ? leftWaveColor : shellMid} stopOpacity={leftActive ? 0.9 : 1} />
            <Stop offset="0.5" stopColor={shellLight} />
            <Stop offset="1" stopColor={rightActive ? rightWaveColor : shellMid} stopOpacity={rightActive ? 0.9 : 1} />
          </LinearGradient>
        </Defs>

        {/* Ground shadow */}
        <Ellipse
          cx="110"
          cy="196"
          rx="62"
          ry="8"
          fill={colors.headphoneShadow}
          fillOpacity={isDark ? 0.65 : 0.45}
        />

        {/* Headband outer arc */}
        <Path
          d="M36 124 C36 62 72 32 110 32 C148 32 184 62 184 124"
          stroke="url(#bandGrad)"
          strokeWidth={14}
          strokeLinecap="round"
        />
        <Path
          d="M44 122 C44 68 76 42 110 42 C144 42 176 68 176 122"
          stroke={colors.surface}
          strokeOpacity={0.35}
          strokeWidth={2}
          strokeLinecap="round"
        />

        {/* Left Earcup */}
        <Rect
          x="22"
          y="114"
          width="24"
          height="58"
          rx="12"
          fill={leftActive ? leftWaveColor : shellMid}
          stroke={leftActive ? leftWaveColor : cushionStroke}
          strokeWidth={2}
        />
        <Rect
          x="42"
          y="110"
          width="26"
          height="66"
          rx="13"
          fill={cushionFill}
          stroke={leftActive ? leftWaveColor : cushionStroke}
          strokeWidth={leftActive ? 2.5 : 1.5}
        />

        {/* Right Earcup */}
        <Rect
          x="174"
          y="114"
          width="24"
          height="58"
          rx="12"
          fill={rightActive ? rightWaveColor : shellMid}
          stroke={rightActive ? rightWaveColor : cushionStroke}
          strokeWidth={2}
        />
        <Rect
          x="152"
          y="110"
          width="26"
          height="66"
          rx="13"
          fill={cushionFill}
          stroke={rightActive ? rightWaveColor : cushionStroke}
          strokeWidth={rightActive ? 2.5 : 1.5}
        />

        {/* Subtle inner driver detail */}
        <Rect x="49" y="128" width="6" height="30" rx="3" fill={colors.outline} />
        <Rect x="165" y="128" width="6" height="30" rx="3" fill={colors.outline} />
      </Svg>

      {/* Subtle ambient soundwave indicator inside active earcup */}
      {activeEar && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: size * 0.44,
            left: leftActive ? size * 0.34 : undefined,
            right: rightActive ? size * 0.34 : undefined,
            opacity: pulseAnim,
          }}
        >
          <Svg width={44} height={56} viewBox="0 0 44 56" fill="none">
            {leftActive ? (
              <>
                <Path
                  d="M8 18 C16 23 16 33 8 38"
                  stroke={activeColor}
                  strokeWidth={3.5}
                  strokeLinecap="round"
                />
                <Path
                  d="M17 11 C29 20 29 36 17 45"
                  stroke={activeColor}
                  strokeOpacity={0.65}
                  strokeWidth={3.5}
                  strokeLinecap="round"
                />
              </>
            ) : (
              <>
                <Path
                  d="M36 18 C28 23 28 33 36 38"
                  stroke={activeColor}
                  strokeWidth={3.5}
                  strokeLinecap="round"
                />
                <Path
                  d="M27 11 C15 20 15 36 27 45"
                  stroke={activeColor}
                  strokeOpacity={0.65}
                  strokeWidth={3.5}
                  strokeLinecap="round"
                />
              </>
            )}
          </Svg>
        </Animated.View>
      )}
    </View>
  );
}
