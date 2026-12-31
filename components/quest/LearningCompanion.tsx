import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Polygon } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { THEME } from '@/constants/theme';

export interface LearningCompanionProps {
  message: string;
  equippedGear: string;
  onJumpToRecommended: () => void;
}

export function LearningCompanion({
  message,
  equippedGear,
  onJumpToRecommended,
}: LearningCompanionProps) {
  const floatY = useSharedValue(0);

  useEffect(() => {
    floatY.value = withRepeat(
      withSequence(withTiming(-4, { duration: 1400 }), withTiming(0, { duration: 1400 })),
      -1,
      true
    );
  }, [floatY]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatY.value }],
  }));

  const cloakColor =
    equippedGear === 'hokage-mantle'
      ? THEME.colors.gold
      : equippedGear === 'kamui-cloak'
        ? THEME.colors.purpleGlow
        : THEME.colors.crimsonGlow;

  return (
    <GlassCard style={styles.card}>
      <Animated.View style={[styles.avatarWrap, animStyle]}>
        <Svg width={56} height={56} viewBox="0 0 64 64">
          <Circle cx={32} cy={32} r={28} fill="rgba(129,43,219,0.18)" stroke={cloakColor} strokeWidth={2} />
          <Polygon points="14,54 32,34 50,54" fill={THEME.colors.charcoal} stroke={cloakColor} strokeWidth={1.8} />
          <Circle cx={32} cy={26} r={12} fill="#181424" stroke={THEME.colors.silverBorder} strokeWidth={1.5} />
          <Path d="M22 25 Q32 21 42 25" stroke={cloakColor} strokeWidth={2.5} fill="none" />
          <Circle cx={36} cy={26} r={2.5} fill={THEME.colors.crimsonGlow} />
        </Svg>
      </Animated.View>

      <View style={styles.textCol}>
        <Text style={styles.title}>SHINOBI GUIDE • {equippedGear.replace(/-/g, ' ').toUpperCase()}</Text>
        <Text style={styles.msg}>{message}</Text>
        <Pressable onPress={onJumpToRecommended} style={styles.jumpBtn}>
          <Text style={styles.jumpText}>Go to Recommended Stage →</Text>
        </Pressable>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12, borderColor: THEME.colors.purpleBorder },
  avatarWrap: { width: 56, height: 56, justifyContent: 'center', alignItems: 'center' },
  textCol: { flex: 1, gap: 4 },
  title: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 0.8 },
  msg: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs, lineHeight: 17 },
  jumpBtn: { alignSelf: 'flex-start', paddingTop: 2 },
  jumpText: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
});
