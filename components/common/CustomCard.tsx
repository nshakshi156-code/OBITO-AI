import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { THEME } from '@/constants/theme';

export type CardAccent = 'none' | 'crimson' | 'purple';

export interface CustomCardProps extends Omit<ViewProps, 'style'> {
  children: React.ReactNode;
  accent?: CardAccent;
  style?: StyleProp<ViewStyle>;
  className?: string;
}

/**
 * Elevated dark surface container with optional crimson or purple accent border.
 */
export function CustomCard({
  children,
  accent = 'none',
  style,
  className,
  ...rest
}: CustomCardProps) {
  return (
    <View
      className={className}
      style={[
        styles.card,
        accent === 'crimson' && styles.crimsonAccent,
        accent === 'purple' && styles.purpleAccent,
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    padding: THEME.spacing.md,
  },
  crimsonAccent: {
    borderColor: THEME.colors.crimson,
  },
  purpleAccent: {
    borderColor: THEME.colors.purple,
  },
});
