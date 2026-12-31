import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { usePathname, useRouter } from 'expo-router';

import { ObitoAnimatedLogo } from '@/components/animations/ObitoAnimatedLogo';
import { CharacterAvatar } from '@/components/common/CharacterAvatar';
import { THEME } from '@/constants/theme';
import { useAppStore } from '@/stores/useAppStore';

interface SidebarItem {
  label: string;
  route: string;
  icon: keyof typeof Ionicons.glyphMap;
  accent: string;
}

const SIDEBAR_ITEMS: SidebarItem[] = [
  { label: 'Dashboard', route: '/dashboard', icon: 'home-outline', accent: THEME.colors.crimsonGlow },
  { label: 'My Learning', route: '/modules/curriculum', icon: 'book-outline', accent: THEME.colors.purpleGlow },
  { label: 'Sharingan AI', route: '/modules/sharingan-ai', icon: 'eye-outline', accent: THEME.colors.crimsonGlow },
  { label: 'Obito Socrates', route: '/modules/obito-socrates', icon: 'chatbubbles-outline', accent: THEME.colors.orangeGlow },
  { label: 'Kamui Library', route: '/modules/kamui-library', icon: 'library-outline', accent: THEME.colors.purpleGlow },
  { label: 'Scrolls of Knowledge', route: '/modules/scrolls', icon: 'document-text-outline', accent: THEME.colors.magentaGlow },
  { label: 'Shinobi Missions', route: '/modules/shinobi-missions', icon: 'flame-outline', accent: THEME.colors.orange },
  { label: 'Infinite Tsukuyomi', route: '/modules/tsukuyomi', icon: 'moon-outline', accent: THEME.colors.crimsonGlow },
  { label: 'Hokage Exam Hall', route: '/modules/hokage-exam', icon: 'ribbon-outline', accent: THEME.colors.goldGlow },
  { label: 'Training Ground', route: '/modules/training-ground', icon: 'flask-outline', accent: THEME.colors.cyan },
  { label: 'Shinobi Quest', route: '/modules/shinobi-quest', icon: 'map-outline', accent: THEME.colors.goldGlow },
  { label: 'Shinobi Arcade', route: '/modules/shinobi-arcade', icon: 'game-controller-outline', accent: THEME.colors.magentaGlow },
  { label: 'Rank System', route: '/modules/power-evolution', icon: 'trophy-outline', accent: THEME.colors.gold },
  { label: 'Leaderboards', route: '/modules/leaderboards', icon: 'podium-outline', accent: THEME.colors.purpleGlow },
  { label: 'Rinnegan Analytics', route: '/modules/rinnegan', icon: 'analytics-outline', accent: THEME.colors.purpleGlow },
  { label: 'Akatsuki Community', route: '/modules/akatsuki', icon: 'people-outline', accent: THEME.colors.crimsonGlow },
  { label: 'Shinobi Focus Guard', route: '/modules/focus-guard', icon: 'shield-checkmark-outline', accent: THEME.colors.crimsonGlow },
];

/**
 * Persistent futuristic desktop sidebar matching the OBITO AI reference layout.
 */
export function DesktopSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const student = useAppStore((s) => s.student);

  return (
    <View style={styles.sidebar} accessibilityRole="menu" accessibilityLabel="Primary Academy Navigation">
      {/* Centered Brand Emblem */}
      <Pressable
        style={styles.brandHeader}
        onPress={() => router.push('/dashboard')}
        accessibilityRole="button"
        accessibilityLabel="Go to Dashboard"
      >
        <ObitoAnimatedLogo size={76} showWordmark={false} />
        <View style={styles.brandTitleRow}>
          <Text style={styles.brandTitle}>OBITO </Text>
          <Text style={styles.brandAccent}>AI</Text>
        </View>
        <Text style={styles.brandSub}>THE SHINOBI ACADEMY</Text>
      </Pressable>

      {/* Navigation List */}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {SIDEBAR_ITEMS.map((item) => {
          const isActive =
            item.route === '/dashboard'
              ? pathname === '/dashboard' || pathname === '/dashboard/index'
              : pathname.startsWith(item.route);

          return (
            <Pressable
              key={item.route}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              accessibilityState={{ selected: isActive }}
              onPress={() => router.push(item.route as never)}
              style={(state) => [
                styles.navItem,
                isActive && styles.navItemActive,
                (state as { hovered?: boolean }).hovered && !isActive && styles.navItemHover,
                state.pressed && styles.navItemPressed,
              ]}
            >
              {isActive ? (
                <LinearGradient
                  colors={['rgba(181, 9, 50, 0.55)', 'rgba(129, 43, 219, 0.25)']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={StyleSheet.absoluteFill}
                />
              ) : null}
              <Ionicons
                name={item.icon}
                size={16}
                color={isActive ? '#FFFFFF' : item.accent}
              />
              <Text
                numberOfLines={1}
                style={[styles.navLabel, isActive && styles.navLabelActive]}
              >
                {item.label}
              </Text>
              {isActive ? (
                <Ionicons name="sparkles" size={12} color={THEME.colors.crimsonGlow} />
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Pinned Bottom Student Profile Card */}
      <Pressable
        style={styles.profileFooter}
        onPress={() => router.push('/dashboard/profile')}
        accessibilityRole="button"
        accessibilityLabel="Open Shinobi Profile"
      >
        <CharacterAvatar size={36} level={student.level} />
        <View style={styles.profileMeta}>
          <Text numberOfLines={1} style={styles.profileName}>
            {student.fullName}
          </Text>
          <Text numberOfLines={1} style={styles.profileRank}>
            {student.shinobiRank} • Level {String(student.level).padStart(2, '0')}
          </Text>
        </View>
        <Ionicons name="settings-outline" size={16} color={THEME.colors.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  sidebar: {
    width: 244,
    backgroundColor: 'rgba(10, 7, 16, 0.98)',
    borderRightWidth: 1,
    borderRightColor: 'rgba(255, 23, 79, 0.22)',
    paddingTop: 14,
    paddingBottom: 12,
  },
  brandHeader: {
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingBottom: 12,
    marginBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(245, 241, 250, 0.08)',
  },
  brandTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  brandTitle: {
    fontFamily: THEME.typography.display.fontFamily,
    fontSize: 18,
    color: THEME.colors.textPrimary,
    letterSpacing: 2,
  },
  brandAccent: {
    fontFamily: THEME.typography.display.fontFamily,
    fontSize: 18,
    color: THEME.colors.crimsonGlow,
    letterSpacing: 2,
  },
  brandSub: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 10,
    color: THEME.colors.textSecondary,
    letterSpacing: 2,
    marginTop: 2,
  },
  scroll: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 3,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    overflow: 'hidden',
  },
  navItemActive: {
    borderWidth: 1,
    borderColor: 'rgba(255, 23, 79, 0.55)',
  },
  navItemHover: {
    backgroundColor: 'rgba(164, 92, 255, 0.12)',
  },
  navItemPressed: {
    opacity: 0.82,
  },
  navLabel: {
    flex: 1,
    fontFamily: 'Exo2_500Medium',
    fontSize: 13,
    color: THEME.colors.textSecondary,
  },
  navLabelActive: {
    fontFamily: 'Exo2_700Bold',
    color: '#FFFFFF',
  },
  profileFooter: {
    marginTop: 8,
    marginHorizontal: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(22, 16, 34, 0.9)',
    borderWidth: 1,
    borderColor: THEME.colors.holographicBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  profileMeta: {
    flex: 1,
  },
  profileName: {
    fontFamily: 'Exo2_700Bold',
    fontSize: 13,
    color: THEME.colors.textPrimary,
  },
  profileRank: {
    fontFamily: 'Rajdhani_600SemiBold',
    fontSize: 11,
    color: THEME.colors.purpleGlow,
  },
});
