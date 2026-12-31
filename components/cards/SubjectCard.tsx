import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import {
  KAMUI_NIGHTFALL,
  resolveSubjectTheme,
  THEME,
} from '@/constants/theme';

export interface SubjectCardProps {
  title: string;
  subtitle?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  accentColor?: string;
  onPress?: () => void;
}

/**
 * Compact KAMUI NIGHTFALL subject shortcut card with automatic
 * subject-specific color accenting, border, and soft icon aura.
 */
export function SubjectCard({
  title,
  subtitle,
  icon,
  accentColor,
  onPress,
}: SubjectCardProps) {
  const subjectTheme = resolveSubjectTheme(title);
  const effectiveAccent = accentColor ?? subjectTheme.accent;
  const effectiveIcon = icon ?? subjectTheme.icon;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}${subtitle ? `, ${subtitle}` : ''}`}
      style={({ pressed }) => [
        styles.card,
        { borderColor: accentColor ? effectiveAccent : subjectTheme.border },
        pressed && styles.pressed,
      ]}
    >
      <View
        style={[
          styles.iconBox,
          {
            borderColor: effectiveAccent,
            backgroundColor: accentColor ? 'rgba(21, 21, 34, 0.9)' : subjectTheme.softBg,
          },
        ]}
      >
        <Ionicons name={effectiveIcon} size={22} color={effectiveAccent} />
      </View>
      <Text numberOfLines={2} style={styles.title}>
        {title}
      </Text>
      {subtitle ? (
        <Text numberOfLines={1} style={styles.subtitle}>
          {subtitle}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: KAMUI_NIGHTFALL.colors.glassFill,
    borderRadius: KAMUI_NIGHTFALL.radius.lg,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 6,
    minHeight: 104,
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: KAMUI_NIGHTFALL.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 12.5,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  subtitle: {
    color: KAMUI_NIGHTFALL.colors.textMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 10.5,
    textAlign: 'center',
  },
});
