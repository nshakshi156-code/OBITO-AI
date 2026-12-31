import React, { useEffect } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { KamuiCinematicBackground } from './KamuiCinematicBackground';
import { ObitoAnimatedLogo } from './ObitoAnimatedLogo';

const HERO_ART = require('@/assets/images/welcome-hero.jpg');

export interface ObitoSplashOverlayProps {
  /** Called once the splash fade-out completes. */
  onFinish: () => void;
  /** Whether fonts or Firebase Auth session restoration are still loading. */
  loading?: boolean;
}

/**
 * Full-screen cinematic OBITO AI Live Splash Screen:
 * 1. Nearly black screen
 * 2. Red moon reveal
 * 3. Glowing crimson Sharingan-inspired eye activation
 * 4. Rotating Kamui-style portal opening
 * 5. Masked shinobi silhouette reveal
 * 6. Animated OBITO AI logo & wordmark
 * 7. Smooth fade transition once auth/bootstrap completes
 */
export function ObitoSplashOverlay({ onFinish, loading = false }: ObitoSplashOverlayProps) {
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();

  const overlayOpacity = useSharedValue(1);
  const moonOpacity = useSharedValue(reducedMotion ? 0.5 : 0);
  const eyeOpacity = useSharedValue(reducedMotion ? 0.85 : 0);
  const portalOpacity = useSharedValue(reducedMotion ? 0.75 : 0);
  const portalScale = useSharedValue(reducedMotion ? 1 : 0.7);
  const portalSpin = useSharedValue(0);
  const heroOpacity = useSharedValue(reducedMotion ? 0.36 : 0);
  const logoOpacity = useSharedValue(reducedMotion ? 1 : 0);

  const logoSize = width >= 768 ? 228 : 186;
  const portalSize = width >= 768 ? 420 : 310;

  useEffect(() => {
    if (reducedMotion) return;

    moonOpacity.value = withTiming(0.65, { duration: 450, easing: Easing.out(Easing.quad) });
    eyeOpacity.value = withDelay(250, withTiming(1, { duration: 400 }));
    portalOpacity.value = withDelay(420, withTiming(0.85, { duration: 500 }));
    portalScale.value = withDelay(
      420,
      withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) })
    );
    portalSpin.value = withRepeat(
      withTiming(360, { duration: 14000, easing: Easing.linear }),
      -1,
      false
    );
    heroOpacity.value = withDelay(650, withTiming(0.36, { duration: 600 }));
    logoOpacity.value = withDelay(850, withTiming(1, { duration: 550 }));
  }, [eyeOpacity, heroOpacity, logoOpacity, moonOpacity, portalOpacity, portalScale, portalSpin, reducedMotion]);

  useEffect(() => {
    if (loading) return;
    const holdMs = reducedMotion ? 320 : 1650;
    const fadeMs = reducedMotion ? 140 : 400;

    const timer = setTimeout(() => {
      overlayOpacity.value = withTiming(0, { duration: fadeMs, easing: Easing.out(Easing.cubic) });
      setTimeout(onFinish, fadeMs + 20);
    }, holdMs);

    return () => clearTimeout(timer);
  }, [loading, onFinish, overlayOpacity, reducedMotion]);

  const fadeStyle = useAnimatedStyle(() => ({ opacity: overlayOpacity.value }));
  const moonStyle = useAnimatedStyle(() => ({ opacity: moonOpacity.value }));
  const eyeStyle = useAnimatedStyle(() => ({ opacity: eyeOpacity.value }));
  const heroStyle = useAnimatedStyle(() => ({ opacity: heroOpacity.value }));
  const logoStyle = useAnimatedStyle(() => ({ opacity: logoOpacity.value }));
  const portalStyle = useAnimatedStyle(() => ({
    opacity: portalOpacity.value,
    transform: [{ scale: portalScale.value }, { rotate: `${portalSpin.value}deg` }],
  }));

  return (
    <Animated.View style={[styles.overlay, fadeStyle]}>
      <KamuiCinematicBackground atmosphere="login" />

      {/* Step 2: Dark Red Moon */}
      <Animated.View style={[styles.moonBackdrop, moonStyle]} pointerEvents="none">
        <Svg width={360} height={360} viewBox="0 0 360 360">
          <Defs>
            <RadialGradient id="redMoonGrad" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor="#DC2626" stopOpacity="0.65" />
              <Stop offset="52%" stopColor="#7F1D1D" stopOpacity="0.32" />
              <Stop offset="100%" stopColor="#050409" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx="180" cy="180" r="175" fill="url(#redMoonGrad)" />
          <Circle cx="180" cy="180" r="98" fill="rgba(185, 28, 28, 0.25)" />
        </Svg>
      </Animated.View>

      {/* Step 5: Masked Shinobi Silhouette */}
      <Animated.View style={[StyleSheet.absoluteFill, heroStyle]} pointerEvents="none">
        <Image source={HERO_ART} style={styles.heroImage} resizeMode="cover" />
      </Animated.View>

      {/* Step 4: Rotating Kamui Portal */}
      <Animated.View
        style={[
          styles.portalWrap,
          { width: portalSize, height: portalSize },
          portalStyle,
        ]}
        pointerEvents="none"
      >
        <Svg width={portalSize} height={portalSize} viewBox="0 0 320 320">
          <Defs>
            <RadialGradient id="kamuiSplashGrad" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor="#812BDB" stopOpacity="0.45" />
              <Stop offset="58%" stopColor="#B50932" stopOpacity="0.22" />
              <Stop offset="100%" stopColor="#050409" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx="160" cy="160" r="154" fill="url(#kamuiSplashGrad)" />
          <Circle
            cx="160"
            cy="160"
            r="134"
            stroke="rgba(164, 92, 255, 0.48)"
            strokeWidth="2"
            strokeDasharray="18 12"
            fill="none"
          />
          <Circle
            cx="160"
            cy="160"
            r="102"
            stroke="rgba(255, 23, 79, 0.52)"
            strokeWidth="1.5"
            strokeDasharray="12 10"
            fill="none"
          />
          <Path
            d="M160 40 C220 85, 220 235, 160 280 C100 235, 100 85, 160 40 Z"
            stroke="rgba(164, 92, 255, 0.28)"
            strokeWidth="1.5"
            fill="none"
          />
        </Svg>
      </Animated.View>

      {/* Step 3: Glowing Crimson Sharingan Eye Ring */}
      <Animated.View style={[styles.eyeRingWrap, eyeStyle]} pointerEvents="none">
        <View style={styles.eyeRingOuter}>
          <View style={styles.eyeRingInner} />
        </View>
      </Animated.View>

      {/* Step 6: Animated OBITO AI Logo */}
      <Pressable
        style={styles.center}
        onPress={loading ? undefined : onFinish}
        accessibilityLabel="OBITO AI Splash Screen"
      >
        <Animated.View style={[styles.logoContainer, logoStyle]}>
          <ObitoAnimatedLogo
            size={logoSize}
            showWordmark
            subtitle="THE SHINOBI ACADEMY"
            tagline="LEARN • TRAIN • EVOLVE"
          />
        </Animated.View>
        <View style={styles.statusRow}>
          <ActivityIndicator size="small" color="#FF334F" />
          <Text style={styles.statusText}>
            {loading ? 'RESTORING SHINOBI SESSION...' : 'AWAKENING SHINOBI SYSTEMS...'}
          </Text>
        </View>
        {!loading ? (
          <Pressable
            onPress={onFinish}
            accessibilityRole="button"
            accessibilityLabel="Skip intro"
            style={{
              marginTop: 14,
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: 'rgba(248, 248, 252, 0.22)',
              backgroundColor: 'rgba(16, 16, 29, 0.72)',
            }}
          >
            <Text style={{ fontFamily: 'Rajdhani_700Bold', fontSize: 11, letterSpacing: 1.5, color: '#C2C2D2' }}>
              SKIP INTRO →
            </Text>
          </Pressable>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 999,
    backgroundColor: '#07070C',
  },
  moonBackdrop: {
    position: 'absolute',
    top: '8%',
    alignSelf: 'center',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  portalWrap: {
    position: 'absolute',
    alignSelf: 'center',
    top: '20%',
  },
  eyeRingWrap: {
    position: 'absolute',
    alignSelf: 'center',
    top: '36%',
  },
  eyeRingOuter: {
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 2,
    borderColor: 'rgba(255, 23, 79, 0.72)',
    backgroundColor: 'rgba(181, 9, 50, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyeRingInner: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 23, 79, 0.5)',
    borderWidth: 2,
    borderColor: '#FF174F',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  logoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 24,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.35)',
    backgroundColor: 'rgba(18, 14, 28, 0.72)',
  },
  statusText: {
    fontFamily: 'Exo2_600SemiBold',
    fontSize: 12,
    letterSpacing: 1.6,
    color: '#DCD4EA',
  },
});
