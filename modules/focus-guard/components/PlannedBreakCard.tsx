import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GlassCard } from '@/components/cards';
import { SecondaryButton } from '@/components/common';
import { FONT_FAMILIES, THEME } from '@/constants/theme';

interface PlannedBreakCardProps {
  presetsMinutes: readonly number[];
  selectedBreakMinutes: number;
  breakUnlocked: boolean;
  onSelectBreakMinutes: (minutes: number) => void;
  onEmergencyBypass: () => void;
}

export function PlannedBreakCard({
  presetsMinutes,
  selectedBreakMinutes,
  breakUnlocked,
  onSelectBreakMinutes,
  onEmergencyBypass,
}: PlannedBreakCardProps) {
  return (
    <GlassCard style={styles.card}>
      <View style={styles.headerRow}>
        <Ionicons
          name={breakUnlocked ? 'lock-open-outline' : 'lock-closed-outline'}
          size={20}
          color={breakUnlocked ? THEME.colors.success : THEME.colors.purpleGlow}
        />
        <Text style={styles.title}>D. Planned Break</Text>
      </View>
      <Text style={styles.subtitle}>
        Status: {breakUnlocked ? 'Unlocked' : 'Locked until AI Checkpoint'} • Planned:{' '}
        {selectedBreakMinutes} minutes
      </Text>

      <View style={styles.chipWrap}>
        {presetsMinutes.map((mins) => {
          const active = mins === selectedBreakMinutes;
          return (
            <Pressable
              key={mins}
              onPress={() => onSelectBreakMinutes(mins)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{mins} min</Text>
            </Pressable>
          );
        })}
      </View>

      <SecondaryButton title="Emergency Bypass (Non-Punitive)" onPress={onEmergencyBypass} />
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 14 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  title: { fontFamily: FONT_FAMILIES.displayBold, fontSize: 16, color: THEME.colors.textPrimary },
  subtitle: { fontFamily: FONT_FAMILIES.body, fontSize: 13, color: THEME.colors.textSecondary, marginBottom: 12 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: 'rgba(18, 15, 27, 0.7)',
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  chipActive: {
    borderColor: THEME.colors.purpleGlow,
    backgroundColor: 'rgba(129, 43, 219, 0.25)',
  },
  chipText: { fontFamily: FONT_FAMILIES.bodyMedium, fontSize: 12, color: THEME.colors.textSecondary },
  chipTextActive: { color: THEME.colors.textPrimary },
});
