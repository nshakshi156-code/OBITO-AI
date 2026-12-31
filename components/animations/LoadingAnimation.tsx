import React, { useEffect, useState } from 'react';
import { AppState, type AppStateStatus, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { THEME } from '@/constants/theme';

export interface LoadingAnimationProps {
  size?: number;
  label?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Dimensional dual-ring SVG loading animation powered by Reanimated.
 */
export function LoadingAnimation({
  size = 64,
  label,
  style,
}: LoadingAnimationProps) {
  const reducedMotion = useReducedMotion();
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const outerRotation = useSharedValue(0);
  const innerRotation = useSharedValue(360);
  const coreScale = useSharedValue(0.88);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      setAppActive(nextState === 'active');
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (reducedMotion || !appActive) {
      cancelAnimation(outerRotation);
      cancelAnimation(innerRotation);
      cancelAnimation(coreScale);
      coreScale.value = 1;
      return;
    }

    outerRotation.value = withRepeat(
      withTiming(360, { duration: 1800, easing: Easing.linear }),
      -1,
      false
    );
    innerRotation.value = withRepeat(
      withTiming(0, { duration: 1400, easing: Easing.linear }),
      -1,
      false
    );
    coreScale.value = withRepeat(
      withTiming(1.12, { duration: 900, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );

    return () => {
      cancelAnimation(outerRotation);
      cancelAnimation(innerRotation);
      cancelAnimation(coreScale);
    };
  }, [appActive, coreScale, innerRotation, outerRotation, reducedMotion]);

  const outerStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${outerRotation.value}deg` }],
  }));

  const innerStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${innerRotation.value}deg` }],
  }));

  const coreStyle = useAnimatedStyle(() => ({
    transform: [{ scale: coreScale.value }],
  }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? 'Loading'}
      style={[styles.container, style]}
    >
      <View style={[styles.spinnerBox, { width: size, height: size }]}>
        <Animated.View style={[StyleSheet.absoluteFill, outerStyle]}>
          <Svg width={size} height={size} viewBox="0 0 100 100">
            <Defs>
              <LinearGradient id="loadCrimson" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor={THEME.colors.crimsonGlow} stopOpacity="1" />
                <Stop offset="100%" stopColor={THEME.colors.crimson} stopOpacity="0.15" />
              </LinearGradient>
            </Defs>
            <Circle
              cx="50"
              cy="50"
              r="42"
              stroke="url(#loadCrimson)"
              strokeWidth="4"
              strokeDasharray="160 110"
              strokeLinecap="round"
              fill="none"
            />
          </Svg>
        </Animated.View>

        <Animated.View style={[StyleSheet.absoluteFill, innerStyle]}>
          <Svg width={size} height={size} viewBox="0 0 100 100">
            <Defs>
              <LinearGradient id="loadPurple" x1="100%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor={THEME.colors.purpleGlow} stopOpacity="1" />
                <Stop offset="100%" stopColor={THEME.colors.purpleDeep} stopOpacity="0.15" />
              </LinearGradient>
            </Defs>
            <Circle
              cx="50"
              cy="50"
              r="28"
              stroke="url(#loadPurple)"
              strokeWidth="3.5"
              strokeDasharray="100 80"
              strokeLinecap="round"
              fill="none"
            />
          </Svg>
        </Animated.View>

        <Animated.View style={[styles.coreDot, coreStyle]} />
      </View>

      {label ? <Text style={styles.label}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: THEME.spacing.sm,
    padding: THEME.spacing.sm,
  },
  spinnerBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  coreDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: THEME.colors.crimsonGlow,
  },
  label: {
    color: THEME.colors.silver,
    fontSize: THEME.fontSizes.sm,
    fontWeight: THEME.fontWeights.medium,
    letterSpacing: 0.6,
  },
});
