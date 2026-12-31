import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';

import { THEME } from '@/constants/theme';

export type OrbState = 'idle' | 'listening' | 'processing' | 'speaking';

export interface SharinganEnergyOrbProps {
  size?: number;
  state?: OrbState;
}

/**
 * Central glowing Sharingan-inspired AI energy orb reacting to idle, listening,
 * processing, and speaking states.
 */
export function SharinganEnergyOrb({
  size = 176,
  state = 'idle',
}: SharinganEnergyOrbProps) {
  const outerSpin = useSharedValue(0);
  const innerSpin = useSharedValue(360);
  const pulse = useSharedValue(1);

  useEffect(() => {
    const outerDuration = state === 'processing' ? 4000 : state === 'listening' ? 8000 : 18000;
    const innerDuration = state === 'processing' ? 3000 : 12000;
    const pulseTarget = state === 'listening' || state === 'speaking' ? 1.12 : 1.05;
    const pulseDuration = state === 'speaking' ? 520 : state === 'listening' ? 750 : 2200;

    outerSpin.value = withRepeat(
      withTiming(360, { duration: outerDuration, easing: Easing.linear }),
      -1,
      false
    );
    innerSpin.value = withRepeat(
      withTiming(0, { duration: innerDuration, easing: Easing.linear }),
      -1,
      false
    );
    pulse.value = withRepeat(
      withTiming(pulseTarget, { duration: pulseDuration, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, [innerSpin, outerSpin, pulse, state]);

  const outerStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${outerSpin.value}deg` }],
  }));

  const innerStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${innerSpin.value}deg` }, { scale: pulse.value }],
  }));

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
    opacity: state === 'idle' ? 0.65 : 0.95,
  }));

  return (
    <View style={[styles.container, { width: size, height: size }]} accessible={false}>
      {/* Ambient crimson-violet halo */}
      <Animated.View style={[StyleSheet.absoluteFill, haloStyle]}>
        <LinearGradient
          colors={['rgba(255, 23, 79, 0.35)', 'rgba(129, 43, 219, 0.32)', 'transparent']}
          style={[styles.halo, { borderRadius: size / 2 }]}
        />
      </Animated.View>

      {/* Outer dimensional ring */}
      <Animated.View style={[StyleSheet.absoluteFill, outerStyle]}>
        <Svg width={size} height={size} viewBox="0 0 200 200">
          <Defs>
            <RadialGradient id="orbCore" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={THEME.colors.crimsonGlow} stopOpacity="0.95" />
              <Stop offset="45%" stopColor={THEME.colors.crimson} stopOpacity="0.55" />
              <Stop offset="85%" stopColor={THEME.colors.purple} stopOpacity="0.25" />
              <Stop offset="100%" stopColor={THEME.colors.deepBlack} stopOpacity="0" />
            </RadialGradient>
          </Defs>

          <Circle cx="100" cy="100" r="88" fill="url(#orbCore)" />
          <Circle
            cx="100"
            cy="100"
            r="84"
            stroke={THEME.colors.purpleGlow}
            strokeWidth="1.8"
            strokeDasharray="16 10"
            fill="none"
          />
          <Circle
            cx="100"
            cy="100"
            r="70"
            stroke={THEME.colors.crimsonGlow}
            strokeWidth="2.2"
            strokeDasharray="24 12"
            fill="none"
          />
        </Svg>
      </Animated.View>

      {/* Inner Sharingan-inspired geometric iris */}
      <Animated.View style={[StyleSheet.absoluteFill, innerStyle]}>
        <Svg width={size} height={size} viewBox="0 0 200 200">
          <Circle
            cx="100"
            cy="100"
            r="50"
            fill="rgba(8, 7, 13, 0.84)"
            stroke={THEME.colors.crimsonGlow}
            strokeWidth="2.6"
          />
          <G fill={THEME.colors.crimsonGlow}>
            <Circle cx="100" cy="58" r="6.5" />
            <Circle cx="136" cy="121" r="6.5" />
            <Circle cx="64" cy="121" r="6.5" />
          </G>
          <Path
            d="M100 58 Q132 82 136 121 Q100 138 64 121 Q68 82 100 58 Z"
            stroke={THEME.colors.purpleGlow}
            strokeWidth="1.6"
            fill="none"
          />
          <Circle
            cx="100"
            cy="100"
            r="14"
            fill={THEME.colors.deepBlack}
            stroke={THEME.colors.crimsonGlow}
            strokeWidth="2.5"
          />
          <Circle cx="100" cy="100" r="5" fill={THEME.colors.textPrimary} />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    flex: 1,
  },
});
