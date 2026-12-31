import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { DimensionalParticles } from '@/components/animations/DimensionalParticles';
import { THEME } from '@/constants/theme';

export type BackgroundAtmosphere = 'default' | 'crimson' | 'purple' | 'burgundy' | 'orange';

export interface AnimatedBackgroundProps {
  atmosphere?: BackgroundAtmosphere;
  withParticles?: boolean;
  style?: StyleProp<ViewStyle>;
}

const ATMOSPHERE_GRADIENTS: Record<BackgroundAtmosphere, readonly [string, string, string]> = {
  default: ['#100D18', '#1C0D1D', '#16112B'],
  crimson: ['#14080E', '#2B0917', '#140D22'],
  purple: ['#0F0C1B', '#1E1138', '#130D24'],
  burgundy: ['#18080F', '#3A081A', '#190E22'],
  orange: ['#140D0B', '#28130D', '#171024'],
};

/**
 * Rich layered atmospheric background with gradient depth and subtle floating particles.
 */
export function AnimatedBackground({
  atmosphere = 'default',
  withParticles = true,
  style,
}: AnimatedBackgroundProps) {
  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none" accessible={false}>
      <LinearGradient
        colors={ATMOSPHERE_GRADIENTS[atmosphere]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.orbTop, { backgroundColor: THEME.colors.crimsonMuted }]} />
      <View style={[styles.orbBottom, { backgroundColor: THEME.colors.purpleMuted }]} />
      {withParticles ? <DimensionalParticles /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  orbTop: {
    position: 'absolute',
    top: -90,
    right: -70,
    width: 240,
    height: 240,
    borderRadius: 120,
    opacity: 0.55,
  },
  orbBottom: {
    position: 'absolute',
    bottom: -100,
    left: -80,
    width: 260,
    height: 260,
    borderRadius: 130,
    opacity: 0.5,
  },
});
