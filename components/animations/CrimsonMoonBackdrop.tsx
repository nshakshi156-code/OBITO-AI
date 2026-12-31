import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';

import { THEME } from '@/constants/theme';

export interface CrimsonMoonBackdropProps {
  variant?: 'full' | 'header';
}

/**
 * Original anime-inspired atmospheric backdrop featuring a glowing crimson moon,
 * dimensional purple aura, and layered mountain-ridge silhouettes.
 */
export function CrimsonMoonBackdrop({ variant = 'full' }: CrimsonMoonBackdropProps) {
  if (variant === 'header') {
    return (
      <View style={styles.headerContainer} pointerEvents="none" accessible={false}>
        <Svg width="100%" height="100%" viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice">
          <Defs>
            <RadialGradient id="headerMoonGlow" cx="78%" cy="32%" r="48%">
              <Stop offset="0%" stopColor={THEME.colors.crimsonGlow} stopOpacity="0.65" />
              <Stop offset="55%" stopColor={THEME.colors.crimson} stopOpacity="0.22" />
              <Stop offset="100%" stopColor={THEME.colors.deepBlack} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx="310" cy="70" r="110" fill="url(#headerMoonGlow)" />
          <Circle
            cx="315"
            cy="68"
            r="46"
            fill={THEME.colors.crimson}
            fillOpacity="0.26"
            stroke={THEME.colors.crimsonGlow}
            strokeWidth="1.2"
          />
          <Circle
            cx="315"
            cy="68"
            r="32"
            stroke={THEME.colors.crimsonGlow}
            strokeWidth="1"
            strokeDasharray="6 4"
            fill="none"
          />
          <Path
            d="M0 190 L70 150 L130 175 L210 135 L290 165 L350 140 L400 165 L400 220 L0 220 Z"
            fill={THEME.colors.deepBlack}
            fillOpacity="0.85"
          />
        </Svg>
      </View>
    );
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}>
      <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <RadialGradient id="moonAura" cx="50%" cy="24%" r="45%">
            <Stop offset="0%" stopColor={THEME.colors.crimsonGlow} stopOpacity="0.85" />
            <Stop offset="40%" stopColor={THEME.colors.crimson} stopOpacity="0.35" />
            <Stop offset="80%" stopColor={THEME.colors.purpleDeep} stopOpacity="0.12" />
            <Stop offset="100%" stopColor={THEME.colors.deepBlack} stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id="skyFade" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor="#12040D" stopOpacity="0.95" />
            <Stop offset="55%" stopColor="#16071A" stopOpacity="0.92" />
            <Stop offset="100%" stopColor={THEME.colors.deepBlack} stopOpacity="1" />
          </LinearGradient>
        </Defs>

        {/* Atmospheric sky */}
        <Path d="M0 0 H400 V800 H0 Z" fill="url(#skyFade)" />

        {/* Crimson moon aura */}
        <Circle cx="200" cy="195" r="190" fill="url(#moonAura)" />

        {/* Glowing Crimson Moon */}
        <Circle
          cx="200"
          cy="195"
          r="92"
          fill={THEME.colors.crimson}
          fillOpacity="0.32"
          stroke={THEME.colors.crimsonGlow}
          strokeWidth="2"
        />
        <Circle
          cx="200"
          cy="195"
          r="66"
          stroke={THEME.colors.crimsonGlow}
          strokeWidth="1.2"
          strokeDasharray="10 6"
          fill="none"
        />
        <Circle
          cx="200"
          cy="195"
          r="34"
          stroke={THEME.colors.textPrimary}
          strokeOpacity="0.45"
          strokeWidth="1"
          fill="none"
        />

        {/* Far mountain silhouette */}
        <Path
          d="M0 370 L65 310 L130 345 L200 285 L270 340 L340 295 L400 335 L400 540 L0 540 Z"
          fill="#14091D"
          fillOpacity="0.88"
        />

        {/* Mid cliff & pagoda-inspired abstract silhouette */}
        <Path
          d="M0 440 L90 405 L145 430 L200 385 L255 430 L320 398 L400 445 L400 800 L0 800 Z"
          fill="#0B0612"
        />

        {/* Horizon dimensional purple mist */}
        <Circle cx="80" cy="520" r="140" fill={THEME.colors.purple} fillOpacity="0.10" />
        <Circle cx="330" cy="560" r="150" fill={THEME.colors.crimson} fillOpacity="0.12" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 220,
  },
});
