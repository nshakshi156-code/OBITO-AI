import React, { useMemo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { KamuiCinematicBackground } from '@/components/animations/KamuiCinematicBackground';

export type LobbyTimeTheme = 'AUTO' | 'MORNING' | 'AFTERNOON' | 'EVENING' | 'NIGHT';
export type ResolvedLobbyPeriod = 'MORNING' | 'AFTERNOON' | 'EVENING' | 'NIGHT';

export interface AcademyLobbyEnvironmentProps {
  mode?: LobbyTimeTheme;
  paused?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function resolveLobbyPeriod(mode: LobbyTimeTheme): ResolvedLobbyPeriod {
  if (mode !== 'AUTO') return mode;
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'MORNING';
  if (hour >= 12 && hour < 17) return 'AFTERNOON';
  if (hour >= 17 && hour < 19) return 'EVENING';
  return 'NIGHT';
}

const PERIOD_PALETTES: Record<
  ResolvedLobbyPeriod,
  {
    sky: readonly [string, string, string];
    celestial: string;
    celestialHalo: string;
    mountainFar: string;
    mountainMid: string;
    silhouette: string;
    mist: string;
  }
> = {
  MORNING: {
    sky: ['#161024', '#3B1E2E', '#593326'],
    celestial: '#FFB34D',
    celestialHalo: '#FF682D',
    mountainFar: '#271A33',
    mountainMid: '#1C1327',
    silhouette: '#0E0A16',
    mist: 'rgba(255, 179, 77, 0.14)',
  },
  AFTERNOON: {
    sky: ['#0B1426', '#152542', '#1C223D'],
    celestial: '#93C5FD',
    celestialHalo: '#60A5FA',
    mountainFar: '#162238',
    mountainMid: '#11192B',
    silhouette: '#090D18',
    mist: 'rgba(96, 165, 250, 0.12)',
  },
  EVENING: {
    sky: ['#120916', '#3A1020', '#4E1F1E'],
    celestial: '#FF682D',
    celestialHalo: '#FF334F',
    mountainFar: '#281124',
    mountainMid: '#1B0C1C',
    silhouette: '#0B0712',
    mist: 'rgba(255, 51, 79, 0.16)',
  },
  NIGHT: {
    sky: ['#07070C', '#140B24', '#0D0C1D'],
    celestial: '#F8F8FC',
    celestialHalo: '#8B5CF6',
    mountainFar: '#151029',
    mountainMid: '#0F0C1F',
    silhouette: '#07070C',
    mist: 'rgba(139, 92, 246, 0.14)',
  },
};

/**
 * Layered cinematic KAMUI HEADQUARTERS lobby environment.
 * Uses local device time (no network or location permission) to transition
 * across Morning, Afternoon, Evening, and Night palettes with mountain/rooftop silhouettes.
 */
export function AcademyLobbyEnvironment({
  mode = 'AUTO',
  paused = false,
  style,
}: AcademyLobbyEnvironmentProps) {
  const period = useMemo(() => resolveLobbyPeriod(mode), [mode]);
  const palette = PERIOD_PALETTES[period];

  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none" accessible={false}>
      {/* Layer 1: Time-aware sky gradient */}
      <LinearGradient
        colors={palette.sky}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Layer 2: Distant moon/sun + layered mountain & rooftop silhouettes */}
      <View style={styles.landscapeWrap}>
        <Svg width="100%" height="100%" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice">
          <Defs>
            <RadialGradient id="lobbyCelestial" cx="76%" cy="28%" r="28%">
              <Stop offset="0%" stopColor={palette.celestial} stopOpacity="0.82" />
              <Stop offset="34%" stopColor={palette.celestialHalo} stopOpacity="0.32" />
              <Stop offset="100%" stopColor="#07070C" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="1200" height="420" fill="url(#lobbyCelestial)" />
          <Circle cx="912" cy="118" r="46" fill={palette.celestial} fillOpacity="0.24" />
          {/* Far mountain range */}
          <Path
            d="M0 320 L140 210 L290 275 L460 175 L640 265 L820 190 L980 250 L1120 185 L1200 245 L1200 420 L0 420 Z"
            fill={palette.mountainFar}
            fillOpacity="0.72"
          />
          {/* Midground ridge */}
          <Path
            d="M0 355 L180 265 L350 310 L540 245 L720 305 L910 255 L1080 300 L1200 270 L1200 420 L0 420 Z"
            fill={palette.mountainMid}
            fillOpacity="0.86"
          />
          {/* Foreground academy rooftop silhouette */}
          <Path
            d="M0 420 L0 365 L120 365 L165 340 L210 365 L260 365 L260 348 L330 332 L400 348 L400 375 L780 375 L825 348 L880 335 L935 348 L980 372 L1200 362 L1200 420 Z"
            fill={palette.silhouette}
            fillOpacity="0.92"
          />
        </Svg>
      </View>

      {/* Layer 3: Subtle mist veil */}
      <LinearGradient
        colors={['transparent', palette.mist, 'rgba(7, 7, 12, 0.86)']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Layer 4: Shared KAMUI NIGHTFALL portal & drifting embers (respects reducedMotion) */}
      <KamuiCinematicBackground atmosphere="dashboard" paused={paused} style={{ opacity: 0.72 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  landscapeWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: '58%',
  },
});
