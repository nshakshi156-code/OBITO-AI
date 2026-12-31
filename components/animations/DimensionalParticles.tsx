import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { THEME } from '@/constants/theme';
import { useMotionPreferences } from '@/hooks/useMotionPreferences';

interface ParticleSpec {
  id: number;
  leftPercent: `${number}%`;
  topPercent: `${number}%`;
  size: number;
  color: string;
  delay: number;
  duration: number;
}

const PARTICLES: ParticleSpec[] = [
  { id: 1, leftPercent: '12%', topPercent: '18%', size: 4, color: THEME.colors.crimsonGlow, delay: 0, duration: 3600 },
  { id: 2, leftPercent: '82%', topPercent: '14%', size: 3, color: THEME.colors.purpleGlow, delay: 400, duration: 4200 },
  { id: 3, leftPercent: '28%', topPercent: '42%', size: 3, color: THEME.colors.silver, delay: 800, duration: 3900 },
  { id: 4, leftPercent: '72%', topPercent: '36%', size: 5, color: THEME.colors.crimson, delay: 200, duration: 4600 },
  { id: 5, leftPercent: '18%', topPercent: '70%', size: 4, color: THEME.colors.purple, delay: 1000, duration: 4100 },
  { id: 6, leftPercent: '86%', topPercent: '66%', size: 3, color: THEME.colors.silver, delay: 600, duration: 3800 },
  { id: 7, leftPercent: '50%', topPercent: '24%', size: 3, color: THEME.colors.purpleGlow, delay: 1200, duration: 4400 },
  { id: 8, leftPercent: '44%', topPercent: '82%', size: 4, color: THEME.colors.crimsonGlow, delay: 300, duration: 4000 },
];

function ParticleDot({ particle, animate }: { particle: ParticleSpec; animate: boolean }) {
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(0.25);

  useEffect(() => {
    if (!animate) {
      cancelAnimation(translateY);
      cancelAnimation(opacity);
      translateY.value = 0;
      opacity.value = 0.25;
      return;
    }
    translateY.value = withDelay(
      particle.delay,
      withRepeat(
        withTiming(-16, { duration: particle.duration, easing: Easing.inOut(Easing.ease) }),
        -1,
        true
      )
    );
    opacity.value = withDelay(
      particle.delay,
      withRepeat(
        withTiming(0.75, { duration: particle.duration * 0.8, easing: Easing.inOut(Easing.ease) }),
        -1,
        true
      )
    );
    return () => {
      cancelAnimation(translateY);
      cancelAnimation(opacity);
    };
  }, [animate, opacity, particle.delay, particle.duration, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.dot,
        {
          left: particle.leftPercent,
          top: particle.topPercent,
          width: particle.size,
          height: particle.size,
          borderRadius: particle.size / 2,
          backgroundColor: particle.color,
        },
        animatedStyle,
      ]}
    />
  );
}

/**
 * Subtle ambient floating particles for dimensional background depth.
 * Respects reduced-motion, AppState backgrounding, and device particle budgets.
 */
export function DimensionalParticles() {
  const { shouldAnimate, particleBudget } = useMotionPreferences();
  if (particleBudget === 0) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}>
      {PARTICLES.slice(0, particleBudget).map((particle) => (
        <ParticleDot key={particle.id} particle={particle} animate={shouldAnimate} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  dot: {
    position: 'absolute',
  },
});
