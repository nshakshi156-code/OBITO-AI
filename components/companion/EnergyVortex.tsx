import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import type { CompanionActivityState } from '@/types/companion.types';

export interface EnergyVortexProps {
  state: CompanionActivityState;
  reducedMotion: boolean;
  batterySaver: boolean;
}

const ORBS = [
  { id: 0, left: 22, delay: 0, dur: 2900, size: 4, color: '#FF304F' },
  { id: 1, left: 34, delay: 450, dur: 3300, size: 3, color: '#8B5CF6' },
  { id: 2, left: 46, delay: 900, dur: 2700, size: 4.5, color: '#EC153B' },
  { id: 3, left: 58, delay: 300, dur: 3500, size: 3, color: '#E66C27' },
  { id: 4, left: 70, delay: 1100, dur: 2800, size: 4, color: '#8B5CF6' },
  { id: 5, left: 28, delay: 1400, dur: 3100, size: 3, color: '#FF304F' },
  { id: 6, left: 64, delay: 700, dur: 3200, size: 3.5, color: '#EC153B' },
];

function RisingSpiralOrb({ left, delay, dur, size, color }: (typeof ORBS)[number]) {
  const p = useSharedValue(0);

  useEffect(() => {
    p.value = withDelay(
      delay,
      withRepeat(withTiming(1, { duration: dur, easing: Easing.out(Easing.quad) }), -1, false)
    );
  }, [delay, dur, p]);

  const style = useAnimatedStyle(() => {
    const v = p.value;
    const opacity = v < 0.2 ? v / 0.2 : v > 0.78 ? (1 - v) / 0.22 : 0.85;
    return {
      opacity,
      transform: [
        { translateY: -v * 230 },
        { translateX: Math.sin(v * Math.PI * 3) * 28 },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.orb,
        {
          left: `${left}%`,
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          shadowColor: color,
        },
        style,
      ]}
    />
  );
}

/**
 * Rising spiral energy particle vortex emerging from the HolographicPlatform.
 */
export function EnergyVortex({ state, reducedMotion, batterySaver }: EnergyVortexProps) {
  const shouldAnimate = !reducedMotion && !batterySaver && state !== 'PAUSED' && state !== 'OFFLINE';
  if (!shouldAnimate) return null;

  return (
    <View style={styles.layer} pointerEvents="none" accessible={false}>
      {ORBS.map((orb) => (
        <RisingSpiralOrb key={orb.id} {...orb} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 66,
    height: 250,
    overflow: 'hidden',
  },
  orb: {
    position: 'absolute',
    bottom: 0,
    shadowOpacity: 0.9,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
  },
});
