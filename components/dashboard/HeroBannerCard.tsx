import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { THEME } from '@/constants/theme';

const HERO_ART = require('@/assets/images/welcome-hero.jpg');

export interface HeroBannerCardProps {
  studentName: string;
  onContinue: () => void;
  compact?: boolean;
}

/**
 * Cinematic crimson-moon & purple-vortex welcome hero banner.
 */
export function HeroBannerCard({ studentName, onContinue, compact = false }: HeroBannerCardProps) {
  const displayName =
    studentName && studentName !== 'Shinobi Student' ? studentName : 'Young Shinobi';

  return (
    <View style={[styles.container, compact && styles.containerCompact]}>
      <Image source={HERO_ART} style={styles.bgImage} resizeMode="cover" />
      <LinearGradient
        colors={['rgba(10, 7, 16, 0.92)', 'rgba(28, 8, 24, 0.58)', 'rgba(85, 22, 148, 0.32)']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.content}>
        <Text style={[styles.welcomeLine, compact && styles.welcomeCompact]}>Welcome back,</Text>
        <Text style={[styles.nameLine, compact && styles.nameCompact]}>{displayName}!</Text>
        <Text style={styles.quote}>
          “In the shadows, you find your true strength.”{'\n'}— Obito Uchiha
        </Text>

        <Pressable
          onPress={onContinue}
          accessibilityRole="button"
          accessibilityLabel="Continue Your Journey"
          style={({ pressed }) => [styles.ctaBtn, pressed && styles.ctaPressed]}
        >
          <LinearGradient
            colors={['#FF174F', '#B50932', '#812BDB']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
          <Ionicons name="compass" size={16} color="#FFFFFF" />
          <Text style={styles.ctaText}>Continue Your Journey</Text>
          <Ionicons name="arrow-forward" size={15} color="#FFFFFF" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 230,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 23, 79, 0.42)',
    backgroundColor: '#0D0916',
    justifyContent: 'center',
  },
  containerCompact: {
    minHeight: 196,
  },
  bgImage: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
    opacity: 0.85,
  },
  content: {
    padding: 22,
    maxWidth: 440,
    gap: 6,
  },
  welcomeLine: {
    fontFamily: THEME.typography.display.fontFamily,
    fontSize: 28,
    color: THEME.colors.textPrimary,
    lineHeight: 34,
  },
  welcomeCompact: {
    fontSize: 22,
    lineHeight: 28,
  },
  nameLine: {
    fontFamily: THEME.typography.display.fontFamily,
    fontSize: 30,
    color: THEME.colors.crimsonGlow,
    lineHeight: 36,
  },
  nameCompact: {
    fontSize: 24,
    lineHeight: 30,
  },
  quote: {
    marginTop: 4,
    fontFamily: 'Exo2_400Regular',
    fontSize: 13,
    color: THEME.colors.textSecondary,
    fontStyle: 'italic',
    lineHeight: 19,
  },
  ctaBtn: {
    marginTop: 12,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    overflow: 'hidden',
  },
  ctaPressed: {
    opacity: 0.86,
    transform: [{ scale: 0.98 }],
  },
  ctaText: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 14,
    color: '#FFFFFF',
    letterSpacing: 0.6,
  },
});
