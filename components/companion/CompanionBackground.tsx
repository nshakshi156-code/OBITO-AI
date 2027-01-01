import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import type {
  CompanionActivityState,
  CompanionParticleDensity,
} from '@/types/companion.types';

export interface CompanionBackgroundProps {
  state: CompanionActivityState;
  effectsEnabled: boolean;
  particleDensity: CompanionParticleDensity;
  reducedMotion: boolean;
  batterySaver: boolean;
}

const PARTICLES = [
  { id: 0, left: 10, size: 3.5, dur: 5200, delay: 0, color: '#FF304F' },
  { id: 1, left: 22, size: 2.5, dur: 6400, delay: 600, color: '#8B5CF6' },
  { id: 2, left: 36, size: 4, dur: 5800, delay: 1300, color: '#E11D36' },
  { id: 3, left: 50, size: 3, dur: 7100, delay: 400, color: '#FF304F' },
  { id: 4, left: 63, size: 2.5, dur: 6200, delay: 1700, color: '#8B5CF6' },
  { id: 5, left: 77, size: 3.5, dur: 5500, delay: 900, color: '#E11D36' },
  { id: 6, left: 89, size: 3, dur: 6800, delay: 2000, color: '#FF304F' },
  { id: 7, left: 15, size: 2.5, dur: 7400, delay: 1100, color: '#8B5CF6' },
  { id: 8, left: 43, size: 3, dur: 6000, delay: 2400, color: '#FF304F' },
  { id: 9, left: 70, size: 3.5, dur: 5700, delay: 1500, color: '#E11D36' },
];

function CompanionEmber({
  left,
  size,
  dur,
  delay,
  color,
}: (typeof PARTICLES)[number]) {
  const p = useSharedValue(0);

  useEffect(() => {
    p.value = withDelay(
      delay,
      withRepeat(withTiming(1, { duration: dur, easing: Easing.linear }), -1, false)
    );
  }, [delay, dur, p]);

  const anim = useAnimatedStyle(() => {
    const v = p.value;
    const opacity = v < 0.18 ? v / 0.18 : v > 0.8 ? (1 - v) / 0.2 : 0.72;
    return {
      opacity,
      transform: [{ translateY: -v * 340 }],
    };
  });

  return (
    <Animated.View
      style={[
        styles.ember,
        {
          left: `${left}%`,
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        },
        anim,
      ]}
    />
  );
}

export function CompanionBackground({
  state,
  effectsEnabled,
  particleDensity,
  reducedMotion,
  batterySaver,
}: CompanionBackgroundProps) {
  const shouldAnimate =
    effectsEnabled && !reducedMotion && !batterySaver && state !== 'PAUSED';

  const count = useMemo(() => {
    if (!shouldAnimate) return 0;
    if (particleDensity === 'low') return 3;
    if (particleDensity === 'medium') return 6;
    return PARTICLES.length;
  }, [particleDensity, shouldAnimate]);

  const topTint =
    state === 'THINKING'
      ? 'rgba(139, 92, 246, 0.22)'
      : state === 'ERROR'
        ? 'rgba(225, 29, 54, 0.28)'
        : state === 'OFFLINE'
          ? 'rgba(100, 116, 139, 0.18)'
          : 'rgba(225, 29, 54, 0.18)';

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}>
      <LinearGradient
        colors={['#07080D', '#10121B', '#0B0914']}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {effectsEnabled ? (
        <>
          <View style={[styles.fogTop, { backgroundColor: topTint }]} />
          <View style={styles.fogBottom} />
        </>
      ) : null}
      {count > 0 ? (
        <View style={styles.emberLayer}>
          {PARTICLES.slice(0, count).map((spec) => (
            <CompanionEmber key={spec.id} {...spec} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fogTop: {
    position: 'absolute',
    top: -120,
    left: '12%',
    width: 320,
    height: 320,
    borderRadius: 160,
    opacity: 0.78,
  },
  fogBottom: {
    position: 'absolute',
    bottom: -140,
    right: -60,
    width: 340,
    height: 340,
    borderRadius: 170,
    backgroundColor: 'rgba(139, 92, 246, 0.14)',
  },
  emberLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 380,
    overflow: 'hidden',
  },
  ember: {
    position: 'absolute',
    bottom: -8,
  },
});
