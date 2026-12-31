import React, { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { THEME } from '@/constants/theme';
import { useMotionPreferences } from '@/hooks/useMotionPreferences';

export interface KamuiPortalProps {
  size?: number;
  paused?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * GPU-accelerated Kamui-inspired rotating dimensional vortex portal.
 * Automatically pauses when backgrounded or when reduced-motion is active.
 */
export function KamuiPortal({ size = 180, paused = false, style }: KamuiPortalProps) {
  const { shouldAnimate } = useMotionPreferences(paused);
  const outerRotate = useSharedValue(0);
  const innerRotate = useSharedValue(0);

  useEffect(() => {
    if (!shouldAnimate) {
      cancelAnimation(outerRotate);
      cancelAnimation(innerRotate);
      return;
    }
    outerRotate.value = withRepeat(
      withTiming(360, { duration: 14000, easing: Easing.linear }),
      -1,
      false
    );
    innerRotate.value = withRepeat(
      withTiming(-360, { duration: 9000, easing: Easing.linear }),
      -1,
      false
    );
    return () => {
      cancelAnimation(outerRotate);
      cancelAnimation(innerRotate);
    };
  }, [innerRotate, outerRotate, shouldAnimate]);

  const outerStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${outerRotate.value}deg` }],
  }));

  const innerStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${innerRotate.value}deg` }],
  }));

  const innerSize = Math.round(size * 0.66);
  const coreSize = Math.round(size * 0.34);

  return (
    <View
      pointerEvents="none"
      accessible={false}
      style={[styles.container, { width: size, height: size }, style]}
    >
      <Animated.View
        style={[
          styles.ringOuter,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
          },
          outerStyle,
        ]}
      />
      <Animated.View
        style={[
          styles.ringInner,
          {
            width: innerSize,
            height: innerSize,
            borderRadius: innerSize / 2,
          },
          innerStyle,
        ]}
      />
      <View
        style={[
          styles.core,
          {
            width: coreSize,
            height: coreSize,
            borderRadius: coreSize / 2,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringOuter: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: THEME.colors.purpleGlow,
    borderTopColor: THEME.colors.crimsonGlow,
    borderRightColor: 'transparent',
    opacity: 0.72,
  },
  ringInner: {
    position: 'absolute',
    borderWidth: 1.5,
    borderColor: THEME.colors.crimsonGlow,
    borderBottomColor: THEME.colors.purpleGlow,
    borderLeftColor: 'transparent',
    opacity: 0.85,
  },
  core: {
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
  },
});
