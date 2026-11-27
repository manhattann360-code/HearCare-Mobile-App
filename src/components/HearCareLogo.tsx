import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '@/theme/tokens';

export function HearCareLogo({ size = 32, color }: { size?: number; color?: string }) {
  const { colors } = useTheme();
  const resolvedColor = color ?? colors.primary;

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <Path
        d="M26 16C18.82 16 13 21.82 13 29C13 33.4 15.2 37.3 18.5 39.6C20.5 41 21.5 43.2 21.5 45.6V46.5C21.5 50.09 24.41 53 28 53C31.1 53 33.7 50.8 34.3 47.8C34.9 44.9 36.2 42.3 38 40.1C40.5 37.1 42 33.2 42 29C42 21.82 36.18 16 29 16H26Z"
        stroke={resolvedColor}
        strokeWidth={3.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M27 23.5C23.41 23.5 20.5 26.41 20.5 30C20.5 32.1 21.5 34 23.1 35.1"
        stroke={resolvedColor}
        strokeWidth={2.8}
        strokeLinecap="round"
      />
      <Path d="M47 22C49.5 24.5 51 27.6 51 31C51 34.4 49.5 37.5 47 40" stroke={resolvedColor} strokeWidth={3} strokeLinecap="round" />
      <Path d="M52.5 17.5C56.2 21.2 58.5 25.9 58.5 31C58.5 36.1 56.2 40.8 52.5 44.5" stroke={resolvedColor} strokeWidth={3} strokeLinecap="round" />
      <Path
        d="M29.5 33.5C29.5 33.5 25 30.6 25 27.9C25 26.6 26.1 25.6 27.3 25.6C28.2 25.6 29 26.1 29.5 26.8C30 26.1 30.8 25.6 31.7 25.6C32.9 25.6 34 26.6 34 27.9C34 30.6 29.5 33.5 29.5 33.5Z"
        fill={resolvedColor}
      />
    </Svg>
  );
}
