import React from 'react';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { ProgressBar } from '@/components/common/ProgressBar';
import { THEME } from '@/constants/theme';

export interface LearningCardProps {
  title: string;
  moduleName: string;
  progress: number;
  imageSource?: ImageSourcePropType;
  onPress?: () => void;
}

/**
 * Illustrated "Continue Learning" card with atmospheric banner artwork and progress bar.
 */
export function LearningCard({
  title,
  moduleName,
  progress,
  imageSource,
  onPress,
}: LearningCardProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.wrapper, THEME.shadows.card, pressed && styles.pressed]}
    >
      {imageSource ? (
        <Image source={imageSource} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : null}
      <LinearGradient
        colors={['rgba(16, 13, 24, 0.45)', 'rgba(16, 13, 24, 0.92)']}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.content}>
        <View style={styles.topRow}>
          <View style={styles.tag}>
            <Text style={styles.tagText}>{moduleName}</Text>
          </View>
          <View style={styles.playCircle}>
            <Ionicons name="play" size={16} color={THEME.colors.textPrimary} />
          </View>
        </View>

        <Text style={styles.title}>{title}</Text>
        <ProgressBar progress={progress} label="Lesson Progress" accent="crimson" height={7} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: THEME.radius.xl,
    borderWidth: 1,
    borderColor: THEME.colors.crimsonBorder,
    overflow: 'hidden',
    minHeight: 152,
    backgroundColor: THEME.colors.charcoal,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  content: {
    flex: 1,
    padding: THEME.spacing.md,
    justifyContent: 'space-between',
    gap: THEME.spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.crimsonMuted,
    borderWidth: 1,
    borderColor: THEME.colors.crimsonBorder,
  },
  tagText: {
    color: THEME.colors.crimsonGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
    letterSpacing: 1,
  },
  playCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: THEME.colors.crimson,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 17,
    letterSpacing: 0.5,
  },
});
