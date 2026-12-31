import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { KAMUI_NIGHTFALL, THEME } from '@/constants/theme';
import { useActiveAccentPreset } from '@/stores/useVisualPreferencesStore';

export interface TabBarItem {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon?: keyof typeof Ionicons.glyphMap;
}

export interface CustomTabBarProps {
  items: TabBarItem[];
  activeKey: string;
  onSelect: (key: string) => void;
  onCenterPress?: () => void;
  centerLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Persistent 5-tab floating bottom navigation bar with a raised glowing crimson center orb.
 */
export function CustomTabBar({
  items,
  activeKey,
  onSelect,
  onCenterPress,
  centerLabel = 'Missions',
  style,
}: CustomTabBarProps) {
  const accent = useActiveAccentPreset();
  const leftItems = items.slice(0, 2);
  const centerItem = items.length === 5 ? items[2] : null;
  const rightItems = items.length === 5 ? items.slice(3, 5) : items.slice(2);

  const renderTab = (item: TabBarItem) => {
    const isActive = item.key === activeKey;
    const iconName = isActive && item.activeIcon ? item.activeIcon : item.icon;

    return (
      <Pressable
        key={item.key}
        accessibilityRole="tab"
        accessibilityLabel={item.label}
        accessibilityState={{ selected: isActive }}
        onPress={() => onSelect(item.key)}
        style={({ pressed }) => [styles.tab, pressed && styles.pressedTab]}
      >
        <Ionicons
          name={iconName}
          size={20}
          color={isActive ? accent.primary : KAMUI_NIGHTFALL.colors.textMuted}
        />
        <Text style={[styles.label, isActive && { color: accent.primary, fontFamily: THEME.fonts.nav }]} numberOfLines={1}>
          {item.label}
        </Text>
      </Pressable>
    );
  };

  const handleCenter = () => {
    if (centerItem) {
      onSelect(centerItem.key);
    } else {
      onCenterPress?.();
    }
  };

  const centerTitle = centerItem?.label ?? centerLabel;
  const centerActive = centerItem ? centerItem.key === activeKey : false;

  return (
    <View style={[styles.outerWrap, style]}>
      <View accessibilityRole="tablist" style={[styles.container, THEME.shadows.card, { borderColor: accent.border }]}>
        <View style={styles.sideGroup}>{leftItems.map(renderTab)}</View>

        <View style={styles.centerSlot}>
          <Text style={[styles.centerLabel, centerActive && styles.activeLabel]} numberOfLines={1}>
            {centerTitle}
          </Text>
        </View>

        <View style={styles.sideGroup}>{rightItems.map(renderTab)}</View>
      </View>

      <Pressable
        accessibilityRole="tab"
        accessibilityLabel={centerTitle}
        accessibilityState={{ selected: centerActive }}
        onPress={handleCenter}
        style={({ pressed }) => [
          styles.centerOrbWrapper,
          THEME.shadows.crimsonGlow,
          { borderColor: accent.primary },
          pressed && styles.centerOrbPressed,
        ]}
      >
        <LinearGradient
          colors={accent.buttonGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.centerOrb}
        >
          <Ionicons
            name={centerItem?.icon ?? 'flame'}
            size={24}
            color={THEME.colors.textPrimary}
          />
        </LinearGradient>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    position: 'relative',
    paddingTop: 18,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(14, 10, 22, 0.95)',
    borderRadius: THEME.radius.xl,
    borderWidth: 1,
    borderColor: THEME.colors.crimsonBorder,
    paddingVertical: 7,
    paddingHorizontal: THEME.spacing.xs,
  },
  sideGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  centerSlot: {
    width: 68,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingTop: 22,
  },
  centerLabel: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.navMedium,
    fontSize: 10,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
    gap: 3,
  },
  pressedTab: {
    opacity: 0.75,
  },
  label: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.navMedium,
    fontSize: 10,
  },
  activeLabel: {
    color: THEME.colors.crimsonGlow,
    fontFamily: THEME.fonts.nav,
  },
  centerOrbWrapper: {
    position: 'absolute',
    top: 0,
    alignSelf: 'center',
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 2,
    borderColor: THEME.colors.crimsonGlow,
    backgroundColor: THEME.colors.deepBlack,
    padding: 2,
  },
  centerOrbPressed: {
    transform: [{ scale: 0.94 }],
  },
  centerOrb: {
    flex: 1,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
