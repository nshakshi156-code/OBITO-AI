import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { THEME } from '@/constants/theme';

export interface SectionTitleProps {
  title: string;
  subtitle?: string;
  accent?: 'crimson' | 'purple';
  rightAction?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Futuristic section heading with vertical accent bar and optional subtitle/action.
 */
export function SectionTitle({
  title,
  subtitle,
  accent = 'crimson',
  rightAction,
  style,
}: SectionTitleProps) {
  return (
    <View style={[styles.container, style]}>
      <View style={styles.leftRow}>
        <View
          style={[
            styles.accentBar,
            { backgroundColor: accent === 'crimson' ? THEME.colors.crimson : THEME.colors.purple },
          ]}
        />
        <View style={styles.textBlock}>
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
      </View>
      {rightAction ? <View>{rightAction}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: THEME.spacing.sm,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: THEME.spacing.sm,
  },
  accentBar: {
    width: 4,
    height: 24,
    borderRadius: THEME.radius.full,
  },
  textBlock: {
    flex: 1,
  },
  title: {
    color: THEME.colors.textPrimary,
    fontSize: THEME.fontSizes.lg,
    fontWeight: THEME.fontWeights.bold,
    letterSpacing: 0.6,
  },
  subtitle: {
    color: THEME.colors.silverMuted,
    fontSize: THEME.fontSizes.xs,
    marginTop: 2,
  },
});
