import React, { useEffect } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { DimensionalParticles } from '@/components/animations/DimensionalParticles';
import { THEME } from '@/constants/theme';

const HERO_ART = require('@/assets/images/welcome-hero.jpg');

/**
 * Cinematic Kamui-inspired shinobi environment with crimson moon,
 * masked shinobi artwork, subtle purple dimensional portals, atmospheric smoke,
 * floating particles, and dark readability overlay.
 */
export function KamuiLoginBackdrop() {
  const portalSpin = useSharedValue(0);
  const auraPulse = useSharedValue(0.65);

  useEffect(() => {
    portalSpin.value = withRepeat(
      withTiming(360, { duration: 28000, easing: Easing.linear }),
      -1,
      false
    );
    auraPulse.value = withRepeat(
      withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, [auraPulse, portalSpin]);

  const portalStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${portalSpin.value}deg` }],
  }));

  const auraStyle = useAnimatedStyle(() => ({
    opacity: auraPulse.value,
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}>
      {/* Base original masked shinobi & crimson moon artwork */}
      <Image source={HERO_ART} style={styles.heroImage} resizeMode="cover" />

      {/* Subtle dimensional purple Kamui portal ring */}
      <Animated.View style={[styles.portalTopRight, portalStyle]}>
        <Svg width={240} height={240} viewBox="0 0 240 240">
          <Defs>
            <RadialGradient id="portalGlow" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={THEME.colors.purple} stopOpacity="0.45" />
              <Stop offset="60%" stopColor={THEME.colors.purple} stopOpacity="0.12" />
              <Stop offset="100%" stopColor={THEME.colors.deepBlack} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx="120" cy="120" r="110" fill="url(#portalGlow)" />
          <Circle
            cx="120"
            cy="120"
            r="84"
            stroke={THEME.colors.purple}
            strokeWidth="1.5"
            strokeDasharray="12 8"
            strokeOpacity="0.65"
            fill="none"
          />
          <Path
            d="M120 36 A84 84 0 0 1 204 120 M120 204 A84 84 0 0 1 36 120"
            stroke={THEME.colors.crimsonGlow}
            strokeWidth="1.5"
            strokeOpacity="0.55"
            fill="none"
          />
        </Svg>
      </Animated.View>

      {/* Atmospheric crimson/purple energy smoke */}
      <Animated.View style={[styles.smokeOrbLeft, auraStyle]} />
      <Animated.View style={[styles.smokeOrbRight, auraStyle]} />

      {/* Dark readability overlay so the glassmorphism login panel stays crisp */}
      <LinearGradient
        colors={[
          'rgba(8, 7, 13, 0.45)',
          'rgba(8, 7, 13, 0.70)',
          'rgba(8, 7, 13, 0.90)',
        ]}
        locations={[0, 0.42, 0.88]}
        style={StyleSheet.absoluteFill}
      />

      {/* Subtle floating energy particles */}
      <DimensionalParticles />
    </View>
  );
}

const styles = StyleSheet.create({
  heroImage: {
    width: '100%',
    height: '100%',
    opacity: 0.78,
  },
  portalTopRight: {
    position: 'absolute',
    top: -40,
    right: -60,
    width: 240,
    height: 240,
  },
  smokeOrbLeft: {
    position: 'absolute',
    bottom: 60,
    left: -90,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(181, 9, 50, 0.22)',
  },
  smokeOrbRight: {
    position: 'absolute',
    top: '35%',
    right: -95,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(129, 43, 219, 0.22)',
  },
});
