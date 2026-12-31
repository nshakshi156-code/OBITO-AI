import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { THEME } from '@/constants/theme';

export interface AbstractSharinganSymbolProps {
  size?: number;
  animate?: boolean;
}

/**
 * Original crimson & purple geometric Sharingan-inspired assistant emblem.
 */
export function AbstractSharinganSymbol({
  size = 42,
  animate = true,
}: AbstractSharinganSymbolProps) {
  const rotation = useSharedValue(0);

  useEffect(() => {
    if (!animate) return;
    rotation.value = withRepeat(
      withTiming(360, { duration: 18000, easing: Easing.linear }),
      -1,
      false
    );
  }, [animate, rotation]);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  return (
    <View style={[styles.wrap, { width: size, height: size }]} accessible={false}>
      <Animated.View style={[StyleSheet.absoluteFill, spinStyle]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Circle
            cx="50"
            cy="50"
            r="44"
            fill="rgba(181, 9, 50, 0.22)"
            stroke={THEME.colors.crimsonGlow}
            strokeWidth="3"
          />
          <Circle
            cx="50"
            cy="50"
            r="28"
            stroke={THEME.colors.purpleGlow}
            strokeWidth="1.5"
            strokeDasharray="8 6"
            fill="none"
          />
          <G fill={THEME.colors.crimsonGlow}>
            <Circle cx="50" cy="22" r="5" />
            <Circle cx="74" cy="64" r="5" />
            <Circle cx="26" cy="64" r="5" />
          </G>
          <Path
            d="M50 22 Q68 38 74 64 Q50 74 26 64 Q32 38 50 22 Z"
            stroke={THEME.colors.crimson}
            strokeWidth="1.4"
            fill="none"
          />
          <Circle cx="50" cy="50" r="9" fill={THEME.colors.deepBlack} stroke={THEME.colors.crimsonGlow} strokeWidth="2" />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
