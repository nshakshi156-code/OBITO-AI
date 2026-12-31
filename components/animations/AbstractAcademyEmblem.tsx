import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Line, LinearGradient, Polygon, Stop } from 'react-native-svg';

import { THEME } from '@/constants/theme';

export interface AbstractAcademyEmblemProps {
  size?: number;
}

/**
 * Temporary original abstract geometric emblem for the OBITO AI welcome screen.
 * Combines crimson and purple accents with subtle continuous rotation.
 */
export function AbstractAcademyEmblem({ size = 180 }: AbstractAcademyEmblemProps) {
  const rotation = useSharedValue(0);
  const pulse = useSharedValue(1);

  useEffect(() => {
    rotation.value = withRepeat(
      withTiming(360, { duration: 24000, easing: Easing.linear }),
      -1,
      false
    );
    pulse.value = withRepeat(
      withTiming(1.06, { duration: 2600, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, [pulse, rotation]);

  const outerOrbitStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const corePulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  return (
    <View style={[styles.wrapper, { width: size, height: size }]} accessible={false}>
      <Animated.View style={[StyleSheet.absoluteFill, outerOrbitStyle]}>
        <Svg width={size} height={size} viewBox="0 0 200 200">
          <Defs>
            <LinearGradient id="crimsonPurpleGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor={THEME.colors.crimson} stopOpacity="0.9" />
              <Stop offset="100%" stopColor={THEME.colors.purple} stopOpacity="0.9" />
            </LinearGradient>
          </Defs>

          {/* Outer dashed geometric ring */}
          <Circle
            cx="100"
            cy="100"
            r="88"
            stroke="url(#crimsonPurpleGrad)"
            strokeWidth="1.5"
            strokeDasharray="10 8"
            fill="none"
          />

          {/* Orbital accent nodes */}
          <Circle cx="100" cy="12" r="5" fill={THEME.colors.crimson} />
          <Circle cx="188" cy="100" r="4" fill={THEME.colors.purple} />
          <Circle cx="100" cy="188" r="5" fill={THEME.colors.crimsonGlow} />
          <Circle cx="12" cy="100" r="4" fill={THEME.colors.purpleGlow} />

          {/* Diagonal axis lines */}
          <Line
            x1="38"
            y1="38"
            x2="162"
            y2="162"
            stroke={THEME.colors.purpleMuted}
            strokeWidth="1"
          />
          <Line
            x1="162"
            y1="38"
            x2="38"
            y2="162"
            stroke={THEME.colors.crimsonMuted}
            strokeWidth="1"
          />
        </Svg>
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, corePulseStyle]}>
        <Svg width={size} height={size} viewBox="0 0 200 200">
          {/* Inner hexagon */}
          <Polygon
            points="100,40 152,70 152,130 100,160 48,130 48,70"
            stroke={THEME.colors.purple}
            strokeWidth="1.5"
            fill={THEME.colors.surface}
            fillOpacity="0.7"
          />

          {/* Inner crimson ring */}
          <Circle
            cx="100"
            cy="100"
            r="34"
            stroke={THEME.colors.crimson}
            strokeWidth="2.5"
            fill="none"
          />

          {/* Core focal point */}
          <Circle cx="100" cy="100" r="12" fill={THEME.colors.crimson} />
          <Circle cx="100" cy="100" r="5" fill={THEME.colors.textPrimary} />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
