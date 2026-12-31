import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { KAMUI_NIGHTFALL, THEME } from '@/constants/theme';
import { useActiveAccentPreset } from '@/stores/useVisualPreferencesStore';

export interface LoadingIndicatorProps {
  label?: string;
  size?: 'small' | 'large';
  color?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Centered KAMUI NIGHTFALL loading indicator reacting to the active accent preset.
 */
export function LoadingIndicator({
  label,
  size = 'large',
  color,
  style,
}: LoadingIndicatorProps) {
  const accent = useActiveAccentPreset();
  const effectiveColor = color ?? accent.primary;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? 'Loading'}
      style={[styles.container, style]}
    >
      <ActivityIndicator size={size} color={effectiveColor} />
      {label ? <Text style={styles.label}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: THEME.spacing.md,
    gap: THEME.spacing.sm,
  },
  label: {
    color: KAMUI_NIGHTFALL.colors.textSecondary,
    fontFamily: THEME.fonts.bodyMedium,
    fontSize: 14,
  },
});
