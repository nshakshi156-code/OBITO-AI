import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, Line, Path, RadialGradient, Stop } from 'react-native-svg';

import type { CompanionActivityState } from '@/types/companion.types';

export interface HolographicPlatformProps {
  state: CompanionActivityState;
  reducedMotion: boolean;
  batterySaver: boolean;
}

/**
 * Layered floating holographic projection platform positioned beneath the companion.
 * Optimized 2.5D perspective SVG + Reanimated rings (zero WebGL overhead on budget Android).
 */
export function HolographicPlatform({
  state,
  reducedMotion,
  batterySaver,
}: HolographicPlatformProps) {
  const shouldAnimate = !reducedMotion && !batterySaver && state !== 'PAUSED';
  const accent =
    state === 'THINKING'
      ? '#8B5CF6'
      : state === 'OFFLINE'
        ? '#64748B'
        : state === 'ERROR'
          ? '#FF304F'
          : '#EC153B';

  const rot = useSharedValue(0);

  useEffect(() => {
    if (!shouldAnimate) return;
    const dur = state === 'THINKING' ? 6000 : state === 'SPEAKING' ? 8000 : 18000;
    rot.value = withRepeat(withTiming(360, { duration: dur, easing: Easing.linear }), -1, false);
  }, [rot, shouldAnimate, state]);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: 0.34 }, { rotate: `${rot.value}deg` }],
  }));

  return (
    <View style={styles.wrap} pointerEvents="none" accessible={false}>
      {/* Upward holographic projection glow */}
      <Svg width={280} height={110} viewBox="0 0 280 110" style={styles.coneSvg}>
        <Defs>
          <RadialGradient id="holoCone" cx="50%" cy="88%" r="54%">
            <Stop offset="0%" stopColor={accent} stopOpacity="0.46" />
            <Stop offset="55%" stopColor="#8B5CF6" stopOpacity="0.18" />
            <Stop offset="100%" stopColor="#05050A" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Ellipse cx="140" cy="96" rx="132" ry="44" fill="url(#holoCone)" />
        <Path
          d="M58 92 L112 8 L168 8 L222 92 Z"
          fill={accent}
          fillOpacity={state === 'SPEAKING' || state === 'LISTENING' ? 0.1 : 0.05}
        />
      </Svg>

      {/* Perspective-flattened rotating concentric rings */}
      <Animated.View style={[styles.ringPlane, spinStyle]}>
        <Svg width={220} height={220} viewBox="0 0 220 220">
          <Circle cx="110" cy="110" r="102" stroke={accent} strokeOpacity="0.72" strokeWidth="2" strokeDasharray="24 14" fill="none" />
          <Circle cx="110" cy="110" r="82" stroke="#8B5CF6" strokeOpacity="0.58" strokeWidth="1.5" strokeDasharray="10 10" fill="none" />
          <Circle cx="110" cy="110" r="56" stroke={accent} strokeOpacity="0.82" strokeWidth="1.8" fill="none" />
          <Circle cx="110" cy="110" r="18" fill={accent} fillOpacity="0.45" />
          <Line x1="110" y1="8" x2="110" y2="38" stroke="#F5F5FA" strokeOpacity="0.4" strokeWidth="1.4" />
          <Line x1="110" y1="182" x2="110" y2="212" stroke="#F5F5FA" strokeOpacity="0.4" strokeWidth="1.4" />
          <Line x1="8" y1="110" x2="38" y2="110" stroke="#F5F5FA" strokeOpacity="0.4" strokeWidth="1.4" />
          <Line x1="182" y1="110" x2="212" y2="110" stroke="#F5F5FA" strokeOpacity="0.4" strokeWidth="1.4" />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    bottom: 62,
    alignSelf: 'center',
    width: 280,
    height: 110,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  coneSvg: {
    position: 'absolute',
    bottom: 0,
  },
  ringPlane: {
    width: 220,
    height: 220,
    marginBottom: -92,
  },
});
