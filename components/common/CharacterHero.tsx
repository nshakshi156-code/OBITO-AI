import React, { useEffect } from 'react';
import {
  Image,
  StyleSheet,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

export interface CharacterHeroProps {
  source?: ImageSourcePropType;
  height?: number;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_HERO = require('@/assets/images/welcome-hero.jpg');

/**
 * Full-bleed character hero illustration with cinematic entrance and gradient vignette overlay.
 */
export function CharacterHero({
  source = DEFAULT_HERO,
  height,
  children,
  style,
}: CharacterHeroProps) {
  const scale = useSharedValue(1.06);
  const opacity = useSharedValue(0.35);

  useEffect(() => {
    scale.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) });
    opacity.value = withTiming(1, { duration: 750, easing: Easing.out(Easing.ease) });
  }, [opacity, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <View style={[styles.container, height ? { height } : StyleSheet.absoluteFill, style]}>
      <Animated.View style={[StyleSheet.absoluteFill, animatedStyle]}>
        <Image source={source} style={styles.image} resizeMode="cover" />
      </Animated.View>

      <LinearGradient
        colors={['rgba(7, 5, 12, 0.25)', 'rgba(16, 13, 24, 0.45)', 'rgba(7, 5, 12, 0.96)']}
        locations={[0, 0.45, 0.92]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
