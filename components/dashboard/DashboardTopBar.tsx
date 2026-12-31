import React, { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { THEME } from '@/constants/theme';

const DEFAULT_AVATAR = require('@/assets/images/shinobi-avatar.jpg');

export interface SearchDestination {
  title: string;
  route: string;
  tag: string;
}

export interface DashboardTopBarProps {
  notificationsCount: number;
  destinations: SearchDestination[];
  onNavigate: (route: string) => void;
  onOpenNotifications: () => void;
  username?: string;
  photoURL?: string | null;
  onOpenProfile?: () => void;
  compact?: boolean;
}

/**
 * Top command bar with live module search, notification badge, and profile pill.
 */
export function DashboardTopBar({
  notificationsCount,
  destinations,
  onNavigate,
  onOpenNotifications,
  username,
  photoURL,
  onOpenProfile,
  compact = false,
}: DashboardTopBarProps) {
  const [query, setQuery] = useState('');

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return destinations
      .filter((d) => d.title.toLowerCase().includes(q) || d.tag.toLowerCase().includes(q))
      .slice(0, 5);
  }, [destinations, query]);

  return (
    <View style={styles.wrapper}>
      <View style={[styles.bar, compact && styles.barCompact]}>
        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={16} color={THEME.colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search anything in OBITO AI..."
            placeholderTextColor={THEME.colors.textMuted}
            style={styles.searchInput}
            accessibilityLabel="Search OBITO AI modules"
          />
          {query.length > 0 ? (
            <Pressable onPress={() => setQuery('')} accessibilityLabel="Clear search">
              <Ionicons name="close-circle" size={16} color={THEME.colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.rightCluster}>
          <Pressable
            onPress={onOpenNotifications}
            style={styles.bellBtn}
            accessibilityRole="button"
            accessibilityLabel="Open notifications"
          >
            <Ionicons name="notifications-outline" size={18} color={THEME.colors.textPrimary} />
            {notificationsCount > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {notificationsCount > 9 ? '9+' : notificationsCount}
                </Text>
              </View>
            ) : null}
          </Pressable>

          {onOpenProfile ? (
            <Pressable
              onPress={onOpenProfile}
              style={styles.academyPill}
              accessibilityRole="button"
              accessibilityLabel="Open student profile"
            >
              <LinearGradient
                colors={['rgba(181, 9, 50, 0.35)', 'rgba(129, 43, 219, 0.35)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
              <Image
                source={photoURL ? { uri: photoURL } : DEFAULT_AVATAR}
                style={{ width: 22, height: 22, borderRadius: 11 }}
              />
              <Text style={styles.academyPillText}>
                @{username || 'shinobi'}
              </Text>
            </Pressable>
          ) : !compact ? (
            <View style={styles.academyPill}>
              <LinearGradient
                colors={['rgba(181, 9, 50, 0.35)', 'rgba(129, 43, 219, 0.35)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
              <Ionicons name="sparkles" size={13} color={THEME.colors.crimsonGlow} />
              <Text style={styles.academyPillText}>You are in the Shinobi Academy</Text>
            </View>
          ) : null}
        </View>
      </View>

      {matches.length > 0 ? (
        <View style={styles.dropdown}>
          {matches.map((item) => (
            <Pressable
              key={item.route}
              onPress={() => {
                setQuery('');
                onNavigate(item.route);
              }}
              style={styles.dropdownItem}
            >
              <Text style={styles.dropdownTitle}>{item.title}</Text>
              <Text style={styles.dropdownTag}>{item.tag}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    zIndex: 20,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  barCompact: {
    gap: 8,
  },
  searchWrap: {
    flex: 1,
    maxWidth: 420,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 13, 28, 0.9)',
    borderWidth: 1,
    borderColor: THEME.colors.holographicBorder,
  },
  searchInput: {
    flex: 1,
    color: THEME.colors.textPrimary,
    fontFamily: 'Exo2_400Regular',
    fontSize: 13,
  },
  rightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bellBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(22, 16, 34, 0.9)',
    borderWidth: 1,
    borderColor: THEME.colors.holographicBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: THEME.colors.crimsonGlow,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 10,
    color: '#FFFFFF',
  },
  academyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(164, 92, 255, 0.45)',
    overflow: 'hidden',
  },
  academyPillText: {
    fontFamily: 'Exo2_600SemiBold',
    fontSize: 12,
    color: THEME.colors.textPrimary,
  },
  dropdown: {
    marginTop: 6,
    maxWidth: 420,
    borderRadius: 12,
    backgroundColor: 'rgba(16, 12, 26, 0.98)',
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    padding: 6,
    gap: 4,
  },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
  },
  dropdownTitle: {
    fontFamily: 'Exo2_600SemiBold',
    fontSize: 13,
    color: THEME.colors.textPrimary,
  },
  dropdownTag: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 11,
    color: THEME.colors.crimsonGlow,
  },
});
