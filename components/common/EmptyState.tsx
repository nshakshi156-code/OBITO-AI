import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Polygon } from 'react-native-svg';

import { SecondaryButton } from '@/components/common/SecondaryButton';
import { KAMUI_NIGHTFALL, THEME } from '@/constants/theme';
import { useActiveAccentPreset } from '@/stores/useVisualPreferencesStore';

export interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Atmospheric empty state placeholder with original geometric emblem and optional action.
 */
export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  style,
}: EmptyStateProps) {
  const accent = useActiveAccentPreset();
  return (
    <View style={[styles.container, style]}>
      <View style={styles.iconWrapper} accessible={false}>
        <Svg width={68} height={68} viewBox="0 0 80 80">
          <Circle
            cx="40"
            cy="40"
            r="34"
            stroke={KAMUI_NIGHTFALL.colors.violetBorder}
            strokeWidth="1.5"
            strokeDasharray="6 5"
            fill={KAMUI_NIGHTFALL.colors.violetSoft}
          />
          <Polygon
            points="40,18 59,29 59,51 40,62 21,51 21,29"
            stroke={accent.primary}
            strokeWidth="1.5"
            fill="none"
          />
          <Circle cx="40" cy="40" r="5" fill={accent.primary} />
        </Svg>
      </View>

      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>

      {actionLabel && onAction ? (
        <SecondaryButton
          title={actionLabel}
          onPress={onAction}
          style={styles.actionButton}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: THEME.spacing.lg,
    borderRadius: THEME.radius.lg,
    backgroundColor: KAMUI_NIGHTFALL.colors.glassFill,
    borderWidth: 1,
    borderColor: KAMUI_NIGHTFALL.colors.glassStroke,
    gap: THEME.spacing.sm,
  },
  iconWrapper: {
    marginBottom: THEME.spacing.xs,
  },
  title: {
    color: KAMUI_NIGHTFALL.colors.textPrimary,
    fontSize: THEME.fontSizes.lg,
    fontWeight: THEME.fontWeights.bold,
    textAlign: 'center',
  },
  description: {
    color: KAMUI_NIGHTFALL.colors.textSecondary,
    fontSize: THEME.fontSizes.sm,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 280,
  },
  actionButton: {
    marginTop: THEME.spacing.xs,
    minWidth: 180,
  },
});
