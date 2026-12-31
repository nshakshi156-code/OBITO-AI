import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { THEME } from '@/constants/theme';

export interface CustomHeaderProps {
  title: string;
  subtitle?: string;
  showBackButton?: boolean;
  onBackPress?: () => void;
  rightAction?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Futuristic navigation header with holographic border, back navigation, and right action slot.
 */
export function CustomHeader({
  title,
  subtitle,
  showBackButton = false,
  onBackPress,
  rightAction,
  style,
}: CustomHeaderProps) {
  const router = useRouter();

  const handleBack = () => {
    if (onBackPress) {
      onBackPress();
      return;
    }
    if (router.canGoBack()) {
      router.back();
    }
  };

  return (
    <View style={[styles.container, style]}>
      <View style={styles.leftSlot}>
        {showBackButton ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={handleBack}
            style={({ pressed }) => [styles.backButton, pressed && styles.backPressed]}
          >
            <Ionicons name="chevron-back" size={20} color={THEME.colors.textPrimary} />
          </Pressable>
        ) : null}
        <View style={styles.titleBlock}>
          <Text numberOfLines={1} style={styles.title}>
            {title}
          </Text>
          {subtitle ? (
            <Text numberOfLines={1} style={styles.subtitle}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      {rightAction ? <View style={styles.rightSlot}>{rightAction}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: THEME.spacing.sm,
    paddingHorizontal: THEME.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.holographicBorder,
    backgroundColor: 'rgba(9, 9, 14, 0.88)',
    minHeight: 60,
  },
  leftSlot: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: THEME.spacing.sm,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.holographicBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backPressed: {
    opacity: 0.75,
  },
  titleBlock: {
    flex: 1,
  },
  title: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: THEME.fontSizes.md,
    letterSpacing: 1.1,
  },
  subtitle: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.navMedium,
    fontSize: THEME.fontSizes.xs,
    marginTop: 2,
    letterSpacing: 0.6,
  },
  rightSlot: {
    marginLeft: THEME.spacing.sm,
  },
});
