import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import {
  AnimatedBackground,
  type BackgroundAtmosphere,
} from '@/components/animations/AnimatedBackground';
import { CrimsonMoonBackdrop } from '@/components/animations/CrimsonMoonBackdrop';
import { KamuiPortal } from '@/components/animations/KamuiPortal';
import { useMotionPreferences } from '@/hooks/useMotionPreferences';

export interface ObitoBackgroundProps {
  atmosphere?: BackgroundAtmosphere;
  showMoon?: boolean;
  showPortal?: boolean;
  withParticles?: boolean;
  paused?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Unified OBITO AI cinematic background combining atmospheric gradients,
 * crimson moon, rotating Kamui portal, and floating embers/particles.
 */
export function ObitoBackground({
  atmosphere = 'default',
  showMoon = false,
  showPortal = false,
  withParticles = true,
  paused = false,
  style,
}: ObitoBackgroundProps) {
  const { shouldAnimate } = useMotionPreferences(paused);

  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none" accessible={false}>
      <AnimatedBackground atmosphere={atmosphere} withParticles={withParticles} />
      {showMoon ? <CrimsonMoonBackdrop /> : null}
      {showPortal ? (
        <View style={styles.portalWrap}>
          <KamuiPortal size={240} paused={!shouldAnimate} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  portalWrap: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.28,
  },
});
