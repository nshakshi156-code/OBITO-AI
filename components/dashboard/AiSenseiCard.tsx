import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { GlowingCard } from '@/components/cards';
import { THEME } from '@/constants/theme';

const SENSEI_ART = require('@/assets/images/welcome-hero.jpg');

export interface AiSenseiCardProps {
  onOpenChat: () => void;
}

/**
 * Right-hand "AI Sensei" card with online status indicator and Sharingan AI shortcut.
 */
export function AiSenseiCard({ onOpenChat }: AiSenseiCardProps) {
  return (
    <GlowingCard variant="crimson" style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Ionicons name="eye" size={15} color={THEME.colors.crimsonGlow} />
          <Text style={styles.title}>AI Sensei</Text>
        </View>
        <View style={styles.onlinePill}>
          <View style={styles.onlineDot} />
          <Text style={styles.onlineText}>Online</Text>
        </View>
      </View>

      <View style={styles.artBox}>
        <Image source={SENSEI_ART} style={styles.artImg} resizeMode="cover" />
        <LinearGradient
          colors={['rgba(12, 8, 20, 0.25)', 'rgba(12, 8, 20, 0.92)']}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.bubble}>
          <Text style={styles.bubbleText}>What will you learn today, Shinobi?</Text>
        </View>
      </View>

      <Pressable
        onPress={onOpenChat}
        accessibilityRole="button"
        accessibilityLabel="Chat with SHARINGAN AI"
        style={({ pressed }) => [styles.chatBtn, pressed && styles.chatPressed]}
      >
        <LinearGradient
          colors={['#B50932', '#6B0F2B']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
        <Ionicons name="aperture-outline" size={14} color="#FFFFFF" />
        <Text style={styles.chatText}>Chat with SHARINGAN AI</Text>
        <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
      </Pressable>
    </GlowingCard>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 15,
    color: THEME.colors.textPrimary,
  },
  onlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  onlineDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: THEME.colors.success,
  },
  onlineText: {
    fontFamily: 'Exo2_600SemiBold',
    fontSize: 11,
    color: THEME.colors.success,
  },
  artBox: {
    height: 116,
    borderRadius: 12,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    alignItems: 'center',
    padding: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 23, 79, 0.25)',
  },
  artImg: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  bubble: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: 'rgba(18, 13, 28, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(164, 92, 255, 0.35)',
  },
  bubbleText: {
    fontFamily: 'Exo2_500Medium',
    fontSize: 11.5,
    color: THEME.colors.textPrimary,
    textAlign: 'center',
  },
  chatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: THEME.colors.crimsonBorder,
    overflow: 'hidden',
  },
  chatPressed: {
    opacity: 0.85,
  },
  chatText: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 12.5,
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
});
