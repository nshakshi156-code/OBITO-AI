import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { GlowingCard } from '@/components/cards';
import { PrimaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';

export interface CelebrationCardProps {
  title: string;
  subtitle: string;
  onDismiss: () => void;
}

/**
 * Accessible reward celebration card supporting reduced-motion accessibility preferences.
 */
export function CelebrationCard({ title, subtitle, onDismiss }: CelebrationCardProps) {
  const [reduceMotion, setReduceMotion] = useState(false);
  const scale = useSharedValue(0.92);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (!active) return;
        setReduceMotion(enabled);
        scale.value = enabled ? 1 : withSpring(1, { damping: 12 });
      })
      .catch(() => {
        scale.value = 1;
      });
    return () => {
      active = false;
    };
  }, [scale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: reduceMotion ? 1 : scale.value }],
  }));

  return (
    <Animated.View style={animStyle}>
      <GlowingCard style={styles.card}>
        <View style={styles.row}>
          <Ionicons name="sparkles" size={24} color={THEME.colors.gold} />
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>
        </View>
        <PrimaryButton title="Awesome!" onPress={onDismiss} />
      </GlowingCard>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: 10, borderColor: THEME.colors.gold },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { color: THEME.colors.gold, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.md },
  subtitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
});
