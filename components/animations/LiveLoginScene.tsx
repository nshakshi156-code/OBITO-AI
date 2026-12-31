import React, { useEffect, useState } from 'react';
import { AppState, type AppStateStatus, Image, Platform, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { DimensionalParticles } from '@/components/animations/DimensionalParticles';
import { THEME } from '@/constants/theme';

const HERO_ART = require('@/assets/images/welcome-hero.jpg');

/**
 * Multi-layered live animated cinematic login backdrop:
 * - Drifting dark red moon with breathing crimson aura
 * - Moving atmospheric fog/smoke bands
 * - Large rotating Kamui-inspired dimensional portal
 * - Original masked shinobi character with idle breathing & cloak sway
 * - Pulsing crimson Sharingan-inspired eye glow
 * - Rising embers & flowing crimson/purple energy particles
 * - AppState background pause & reduced-motion fallback
 */
export function LiveLoginScene() {
  const reducedMotion = useReducedMotion();
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');

  const moonDriftX = useSharedValue(0);
  const portalSpin = useSharedValue(0);
  const portalReverseSpin = useSharedValue(0);
  const characterBreath = useSharedValue(0);
  const eyePulse = useSharedValue(0.6);
  const fogDrift = useSharedValue(-30);
  const energyPulse = useSharedValue(0.45);
  const parallaxX = useSharedValue(0);
  const parallaxY = useSharedValue(0);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next: AppStateStatus) => {
      setAppActive(next === 'active');
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web' || reducedMotion) return;
    const handleMouseMove = (e: MouseEvent) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
      const ny = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
      parallaxX.value = withTiming(nx * 10, { duration: 300 });
      parallaxY.value = withTiming(ny * 6, { duration: 300 });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [parallaxX, parallaxY, reducedMotion]);

  useEffect(() => {
    if (reducedMotion || !appActive) {
      cancelAnimation(moonDriftX);
      cancelAnimation(portalSpin);
      cancelAnimation(portalReverseSpin);
      cancelAnimation(characterBreath);
      cancelAnimation(eyePulse);
      cancelAnimation(fogDrift);
      cancelAnimation(energyPulse);
      return;
    }

    moonDriftX.value = withRepeat(
      withTiming(18, { duration: 9000, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
    portalSpin.value = withRepeat(
      withTiming(360, { duration: 24000, easing: Easing.linear }),
      -1,
      false
    );
    portalReverseSpin.value = withRepeat(
      withTiming(-360, { duration: 16000, easing: Easing.linear }),
      -1,
      false
    );
    characterBreath.value = withRepeat(
      withTiming(1, { duration: 3400, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
    eyePulse.value = withRepeat(
      withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
    fogDrift.value = withRepeat(
      withTiming(30, { duration: 7500, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
    energyPulse.value = withRepeat(
      withTiming(0.9, { duration: 2800, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, [
    appActive,
    characterBreath,
    energyPulse,
    eyePulse,
    fogDrift,
    moonDriftX,
    portalReverseSpin,
    portalSpin,
    reducedMotion,
  ]);

  const moonStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: moonDriftX.value + parallaxX.value * 0.4 }],
  }));

  const portalStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: parallaxX.value * 0.6 },
      { translateY: parallaxY.value * 0.6 },
      { rotate: `${portalSpin.value}deg` },
    ],
  }));

  const portalInnerStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${portalReverseSpin.value}deg` }],
  }));

  const characterStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: parallaxX.value * -0.5 },
      { translateY: characterBreath.value * -6 + parallaxY.value * -0.4 },
      { scale: 1.03 + characterBreath.value * 0.018 },
    ],
  }));

  const eyeGlowStyle = useAnimatedStyle(() => ({
    opacity: eyePulse.value,
    transform: [{ scale: 0.92 + eyePulse.value * 0.18 }],
  }));

  const fogStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: fogDrift.value }],
  }));

  const energyStyle = useAnimatedStyle(() => ({
    opacity: energyPulse.value,
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}>
      {/* Layer 1: Dark Red Moon */}
      <Animated.View style={[styles.moonWrap, moonStyle]}>
        <Svg width={340} height={340} viewBox="0 0 340 340">
          <Defs>
            <RadialGradient id="liveRedMoon" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor="#DC2626" stopOpacity="0.65" />
              <Stop offset="55%" stopColor="#7F1D1D" stopOpacity="0.28" />
              <Stop offset="100%" stopColor="#050409" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx="170" cy="170" r="165" fill="url(#liveRedMoon)" />
          <Circle cx="170" cy="170" r="88" fill="rgba(185, 28, 28, 0.25)" />
        </Svg>
      </Animated.View>

      {/* Layer 2: Large Rotating Kamui Portal */}
      <Animated.View style={[styles.portalWrap, portalStyle]}>
        <Svg width={360} height={360} viewBox="0 0 360 360">
          <Defs>
            <RadialGradient id="livePortalGlow" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={THEME.colors.purple} stopOpacity="0.52" />
              <Stop offset="58%" stopColor={THEME.colors.crimson} stopOpacity="0.22" />
              <Stop offset="100%" stopColor={THEME.colors.deepBlack} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx="180" cy="180" r="172" fill="url(#livePortalGlow)" />
          <Circle
            cx="180"
            cy="180"
            r="146"
            stroke="rgba(164, 92, 255, 0.45)"
            strokeWidth="2"
            strokeDasharray="18 12"
            fill="none"
          />
          <Path
            d="M180 42 C248 92, 248 268, 180 318 C112 268, 112 92, 180 42 Z"
            stroke="rgba(255, 23, 79, 0.32)"
            strokeWidth="1.5"
            fill="none"
          />
        </Svg>
      </Animated.View>

      <Animated.View style={[styles.portalInnerWrap, portalInnerStyle]}>
        <Svg width={220} height={220} viewBox="0 0 220 220">
          <Circle
            cx="110"
            cy="110"
            r="92"
            stroke="rgba(255, 23, 79, 0.48)"
            strokeWidth="1.5"
            strokeDasharray="10 8"
            fill="none"
          />
        </Svg>
      </Animated.View>

      {/* Layer 3: Original Masked Shinobi Character with Idle Breathing */}
      <Animated.View style={[StyleSheet.absoluteFill, characterStyle]}>
        <Image source={HERO_ART} style={styles.heroImage} resizeMode="cover" />
      </Animated.View>

      {/* Layer 4: Pulsing Crimson Sharingan Eye Aura */}
      <Animated.View style={[styles.eyeGlowWrap, eyeGlowStyle]}>
        <View style={styles.eyeGlowCore} />
      </Animated.View>

      {/* Layer 5: Moving Smoke & Atmospheric Fog */}
      <Animated.View style={[styles.fogBand, fogStyle]}>
        <LinearGradient
          colors={['transparent', 'rgba(129, 43, 219, 0.16)', 'rgba(181, 9, 50, 0.22)', 'transparent']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      {/* Layer 6: Flowing Crimson/Purple Energy Vignette */}
      <Animated.View style={[StyleSheet.absoluteFill, energyStyle]}>
        <LinearGradient
          colors={[
            'rgba(8, 7, 13, 0.55)',
            'rgba(181, 9, 50, 0.14)',
            'rgba(129, 43, 219, 0.16)',
            'rgba(8, 7, 13, 0.92)',
          ]}
          locations={[0, 0.3, 0.65, 1]}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      {/* Layer 7: Floating Embers & Dimensional Particles */}
      {!reducedMotion && appActive ? <DimensionalParticles /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  moonWrap: {
    position: 'absolute',
    top: 12,
    alignSelf: 'center',
  },
  portalWrap: {
    position: 'absolute',
    top: 30,
    right: -40,
  },
  portalInnerWrap: {
    position: 'absolute',
    top: 100,
    right: 30,
  },
  heroImage: {
    width: '100%',
    height: '100%',
    opacity: 0.42,
  },
  eyeGlowWrap: {
    position: 'absolute',
    top: '23%',
    alignSelf: 'center',
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(255, 23, 79, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyeGlowCore: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(255, 23, 79, 0.72)',
  },
  fogBand: {
    position: 'absolute',
    bottom: '22%',
    left: -60,
    right: -60,
    height: 180,
  },
});
