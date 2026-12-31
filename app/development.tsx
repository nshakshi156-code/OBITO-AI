import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { GlassCard, GlowingCard } from '@/components/cards';
import {
  CustomHeader,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '@/components/common';
import { THEME } from '@/constants/theme';
import { useAppStore } from '@/stores/useAppStore';

export default function DevelopmentScreen() {
  const router = useRouter();
  const hasEnteredAcademy = useAppStore((state) => state.hasEnteredAcademy);

  return (
    <ScreenContainer withParticles padded={false}>
      <CustomHeader
        title="OBITO AI"
        subtitle="Development Hub • Phase 01 & 02"
        showBackButton
      />

      <View style={styles.content}>
        <GlowingCard variant="crimson">
          <Text style={styles.cardTitle}>Architecture Initialized</Text>
          <Text style={styles.cardBody}>
            Phase 01 navigation and Phase 02 Hybrid UI Design System are active. Expo Router,
            TypeScript strict mode, NativeWind, Reanimated, Zustand, and SVG are configured.
          </Text>
        </GlowingCard>

        <GlassCard>
          <Text style={styles.cardTitle}>Session State</Text>
          <Text style={styles.cardBody}>
            Academy Entry Flag: {hasEnteredAcademy ? 'Entered' : 'Not Entered'}
          </Text>
          <Text style={styles.cardHint}>
            Use the button below to inspect the full Phase 02 UI Design System Preview.
          </Text>
        </GlassCard>

        <View style={styles.actions}>
          <PrimaryButton
            title="Open Design System Preview"
            icon={<Ionicons name="color-palette-outline" size={18} color={THEME.colors.textPrimary} />}
            onPress={() => router.push('/design-preview')}
          />
          <SecondaryButton
            title="Return to Welcome Screen"
            onPress={() => router.back()}
          />
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    padding: THEME.spacing.lg,
    gap: THEME.spacing.md,
  },
  cardTitle: {
    color: THEME.colors.textPrimary,
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 4,
  },
  cardBody: {
    color: THEME.colors.silverMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  cardHint: {
    color: THEME.colors.purpleGlow,
    fontSize: 12,
    marginTop: THEME.spacing.xs,
  },
  actions: {
    marginTop: 'auto',
    gap: THEME.spacing.sm,
    paddingBottom: THEME.spacing.sm,
  },
});
