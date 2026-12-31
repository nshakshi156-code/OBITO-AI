import React from 'react';
import { Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { AnimatedBackground, type BackgroundAtmosphere } from '@/components/animations';
import { GlassCard, GlowingCard } from '@/components/cards';
import { CustomHeader, ScreenContainer, SectionTitle } from '@/components/common';
import { THEME } from '@/constants/theme';

export interface ModuleHighlight {
  title: string;
  detail: string;
  icon: keyof typeof Ionicons.glyphMap;
}

export interface ModuleAtmosphereScreenProps {
  title: string;
  subtitle: string;
  atmosphere: BackgroundAtmosphere;
  glowVariant: 'crimson' | 'purple' | 'dimensional';
  accentColor: string;
  badgeText: string;
  description: string;
  heroImage?: ImageSourcePropType;
  highlights: ModuleHighlight[];
}

/**
 * Reusable atmospheric module shell giving each Academy realm its own visual identity.
 */
export function ModuleAtmosphereScreen({
  title,
  subtitle,
  atmosphere,
  glowVariant,
  accentColor,
  badgeText,
  description,
  heroImage,
  highlights,
}: ModuleAtmosphereScreenProps) {
  return (
    <ScreenContainer padded={false}>
      <AnimatedBackground atmosphere={atmosphere} />
      <CustomHeader title={title} subtitle={subtitle} showBackButton />

      <ScreenContainer scrollable padded={false} edges={['left', 'right']} style={styles.transparentBg}>
        <View style={styles.content}>
          {heroImage ? (
            <View style={styles.heroCard}>
              <Image source={heroImage} style={StyleSheet.absoluteFill} resizeMode="cover" />
              <LinearGradient
                colors={['rgba(16, 13, 24, 0.25)', 'rgba(16, 13, 24, 0.92)']}
                style={StyleSheet.absoluteFill}
              />
              <View style={styles.heroInner}>
                <View style={[styles.badge, { borderColor: accentColor }]}>
                  <Text style={[styles.badgeText, { color: accentColor }]}>{badgeText}</Text>
                </View>
                <Text style={styles.heroTitle}>{title}</Text>
              </View>
            </View>
          ) : null}

          <GlowingCard variant={glowVariant}>
            {!heroImage ? (
              <View style={[styles.badge, { borderColor: accentColor, marginBottom: 8 }]}>
                <Text style={[styles.badgeText, { color: accentColor }]}>{badgeText}</Text>
              </View>
            ) : null}
            <Text style={styles.description}>{description}</Text>
          </GlowingCard>

          <SectionTitle title="Realm Capabilities" accent={glowVariant === 'purple' ? 'purple' : 'crimson'} />

          <View style={styles.list}>
            {highlights.map((item) => (
              <GlassCard key={item.title} style={styles.highlightCard}>
                <View style={styles.highlightRow}>
                  <View style={[styles.iconBox, { borderColor: accentColor }]}>
                    <Ionicons name={item.icon} size={20} color={accentColor} />
                  </View>
                  <View style={styles.highlightText}>
                    <Text style={styles.highlightTitle}>{item.title}</Text>
                    <Text style={styles.highlightDetail}>{item.detail}</Text>
                  </View>
                </View>
              </GlassCard>
            ))}
          </View>
        </View>
      </ScreenContainer>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  transparentBg: {
    backgroundColor: 'transparent',
  },
  content: {
    padding: THEME.spacing.md,
    gap: THEME.spacing.md,
    paddingBottom: THEME.spacing.xxl,
  },
  heroCard: {
    height: 164,
    borderRadius: THEME.radius.xl,
    borderWidth: 1,
    borderColor: THEME.colors.holographicBorder,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  heroInner: {
    padding: THEME.spacing.md,
    gap: 6,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
    backgroundColor: 'rgba(16, 13, 24, 0.72)',
  },
  badgeText: {
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
    letterSpacing: 1.2,
  },
  heroTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 22,
  },
  description: {
    color: THEME.colors.textSecondary,
    fontFamily: THEME.fonts.body,
    fontSize: 14,
    lineHeight: 21,
  },
  list: {
    gap: THEME.spacing.sm,
  },
  highlightCard: {
    paddingVertical: 2,
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.md,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: THEME.colors.charcoal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  highlightText: {
    flex: 1,
    gap: 2,
  },
  highlightTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 15,
  },
  highlightDetail: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 12,
    lineHeight: 18,
  },
});
