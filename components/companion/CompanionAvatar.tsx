import React, { useEffect, useState, useCallback } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import {
  EXPRESSION_SPECS,
  type AvatarExpression,
  type AvatarGesture,
} from '@/services/companion/avatarExpressionController';
import type {
  CompanionActivityState,
  CompanionAnimationIntensity,
  CompanionAvatarVariant,
} from '@/types/companion.types';

const Companion3DRenderer = React.lazy(async () => {
  const renderer = await import('./Companion3DRenderer');
  return { default: renderer.Companion3DRenderer };
});

const HERO_ART = require('@/assets/images/welcome-hero.jpg');
const LIVE_GIF = require('@/assets/images/obito-ai-live.gif');
const SHINOBI_PORTRAIT = require('@/assets/images/shinobi-avatar.jpg');
const CHIBI_PORTRAIT = require('@/assets/images/login-chibi-character.jpg');
const PORTAL_BG = require('@/assets/images/kamui-portal.jpg');

export interface CompanionAvatarProps {
  state: CompanionActivityState;
  variant: CompanionAvatarVariant;
  animationIntensity: CompanionAnimationIntensity;
  reducedMotion: boolean;
  batterySaver: boolean;
  expression?: AvatarExpression;
  gesture?: AvatarGesture;
}

/** Cinematic stage with artwork fallback while the GLB loads. */
export function CompanionAvatar({
  state,
  variant,
  reducedMotion,
  batterySaver,
  expression = 'friendly',
}: CompanionAvatarProps) {
  const [modelReady, setModelReady] = useState(false);
  const handleModelReady = useCallback(() => setModelReady(true), []);
  const use3D = variant !== 'chibi' && variant !== 'shinobi-portrait';
  const spec = EXPRESSION_SPECS[expression] ?? EXPRESSION_SPECS.neutral;
  const shouldAnimate = !reducedMotion && !batterySaver && state !== 'PAUSED';
  const accentColor = state === 'OFFLINE' ? '#64748B' : spec.accentColor;

  const auraOpacity = useSharedValue(0.32);
  const breatheScale = useSharedValue(1);

  useEffect(() => {
    if (!shouldAnimate) {
      auraOpacity.value = 0.24;
      breatheScale.value = 1;
      return;
    }

    const active = state === 'SPEAKING' || state === 'LISTENING' || state === 'THINKING';
    auraOpacity.value = withRepeat(
      withSequence(
        withTiming(active ? 0.62 : 0.4, { duration: active ? 900 : 2400, easing: Easing.inOut(Easing.ease) }),
        withTiming(active ? 0.28 : 0.22, { duration: active ? 900 : 2400, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    breatheScale.value = withRepeat(
      withSequence(
        withTiming(active ? 1.035 : 1.015, { duration: 2400, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, [auraOpacity, breatheScale, shouldAnimate, state]);

  const auraStyle = useAnimatedStyle(() => ({
    opacity: auraOpacity.value,
  }));

  const characterStyle = useAnimatedStyle(() => ({
    transform: [{ scale: breatheScale.value }],
  }));

  const source =
    variant === 'chibi'
      ? CHIBI_PORTRAIT
      : variant === 'shinobi-portrait'
        ? SHINOBI_PORTRAIT
        : state === 'SPEAKING' || state === 'THINKING'
          ? LIVE_GIF
          : HERO_ART;

  return (
    <View style={styles.stage}>
      {/* Layer 1: Full-bleed dimensional portal backdrop */}
      <Image
        source={PORTAL_BG}
        style={styles.portalBg}
        resizeMode="cover"
        accessible={false}
      />

      {/* Layer 2: Dynamic crimson/violet energy aura reacting to voice/AI state */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: accentColor },
          auraStyle,
        ]}
      />

      {/* Layer 3: Full-bleed character artwork */}
      <Animated.View style={[styles.characterLayer, shouldAnimate ? characterStyle : undefined, use3D && modelReady ? { opacity: 0 } : undefined]}>
        <Image
          source={source}
          style={styles.characterImage}
          resizeMode={variant === 'chibi' ? 'contain' : 'cover'}
          accessibilityLabel="OBITO LIVE cinematic companion visual"
        />
      </Animated.View>

      {use3D && (
        <React.Suspense fallback={null}><Companion3DRenderer
          state={state}
          reducedMotion={reducedMotion}
          batterySaver={batterySaver}
          onReady={handleModelReady}
        /></React.Suspense>
      )}

      {/* Layer 4: Cinematic top vignette & smooth lower mist fade into control dock */}
      <LinearGradient
        colors={['rgba(5,5,10,0.72)', 'rgba(5,5,10,0.08)', 'rgba(5,5,10,0.34)', 'rgba(5,5,10,0.96)']}
        locations={[0, 0.25, 0.65, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    flex: 1,
    width: '100%',
    minHeight: 380,
    overflow: 'hidden',
    backgroundColor: '#05050A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  portalBg: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
    opacity: 0.48,
  },
  characterLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  characterImage: {
    width: '100%',
    height: '100%',
  },
});

