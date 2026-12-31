import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { GlassCard } from '@/components/cards';
import { type LobbyTimeTheme } from '@/components/dashboard/AcademyLobbyEnvironment';
import { FONT_FAMILIES, KAMUI_NIGHTFALL } from '@/constants/theme';
import { useActiveAccentPreset } from '@/stores/useVisualPreferencesStore';

const TIME_MODES: LobbyTimeTheme[] = ['AUTO', 'MORNING', 'AFTERNOON', 'EVENING', 'NIGHT'];

export interface DashboardCustomizerBarProps {
  lobbyTimeMode: LobbyTimeTheme;
  onChangeTimeMode: (mode: LobbyTimeTheme) => void;
  showStreak: boolean;
  onToggleStreak: () => void;
  showFeatured: boolean;
  onToggleFeatured: () => void;
  onClose: () => void;
  onReset: () => void;
}

/**
 * Accessible Edit Dashboard panel (no drag-and-drop required).
 * Allows switching time-based lobby atmosphere and toggling optional sections.
 */
export function DashboardCustomizerBar({
  lobbyTimeMode,
  onChangeTimeMode,
  showStreak,
  onToggleStreak,
  showFeatured,
  onToggleFeatured,
  onClose,
  onReset,
}: DashboardCustomizerBarProps) {
  const accent = useActiveAccentPreset();

  return (
    <GlassCard style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Ionicons name="options-outline" size={16} color={accent.primary} />
          <Text style={styles.title}>Customise KAMUI Headquarters</Text>
        </View>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close dashboard customiser"
          style={styles.closeBtn}
        >
          <Text style={styles.closeText}>Done</Text>
        </Pressable>
      </View>

      <Text style={styles.label}>Lobby Time Atmosphere (local device clock)</Text>
      <View style={styles.chipRow}>
        {TIME_MODES.map((m) => {
          const active = lobbyTimeMode === m;
          return (
            <Pressable
              key={m}
              onPress={() => onChangeTimeMode(m)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[
                styles.chip,
                active && { backgroundColor: accent.muted, borderColor: accent.primary },
              ]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{m}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.label}>Optional Sections</Text>
      <View style={styles.chipRow}>
        <Pressable
          onPress={onToggleStreak}
          accessibilityRole="switch"
          accessibilityState={{ checked: showStreak }}
          style={[
            styles.chip,
            showStreak && { backgroundColor: accent.muted, borderColor: accent.primary },
          ]}
        >
          <Text style={[styles.chipText, showStreak && styles.chipTextActive]}>
            Streak Strip: {showStreak ? 'ON' : 'OFF'}
          </Text>
        </Pressable>
        <Pressable
          onPress={onToggleFeatured}
          accessibilityRole="switch"
          accessibilityState={{ checked: showFeatured }}
          style={[
            styles.chip,
            showFeatured && { backgroundColor: accent.muted, borderColor: accent.primary },
          ]}
        >
          <Text style={[styles.chipText, showFeatured && styles.chipTextActive]}>
            Featured Modules: {showFeatured ? 'ON' : 'OFF'}
          </Text>
        </Pressable>
        <Pressable onPress={onReset} style={styles.resetBtn}>
          <Text style={styles.resetText}>Restore Defaults</Text>
        </Pressable>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontFamily: FONT_FAMILIES.nav,
    fontSize: 15,
    color: KAMUI_NIGHTFALL.colors.textPrimary,
  },
  closeBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: KAMUI_NIGHTFALL.colors.glassStrokeStrong,
    justifyContent: 'center',
  },
  closeText: {
    fontFamily: FONT_FAMILIES.nav,
    fontSize: 12,
    color: KAMUI_NIGHTFALL.colors.textPrimary,
  },
  label: {
    fontFamily: FONT_FAMILIES.bodyMedium,
    fontSize: 11.5,
    color: KAMUI_NIGHTFALL.colors.textMuted,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: KAMUI_NIGHTFALL.colors.glassStroke,
    backgroundColor: 'rgba(11, 11, 20, 0.72)',
    justifyContent: 'center',
  },
  chipText: {
    fontFamily: FONT_FAMILIES.nav,
    fontSize: 11.5,
    color: KAMUI_NIGHTFALL.colors.textSecondary,
    letterSpacing: 0.6,
  },
  chipTextActive: {
    color: KAMUI_NIGHTFALL.colors.textPrimary,
  },
  resetBtn: {
    minHeight: 40,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  resetText: {
    fontFamily: FONT_FAMILIES.bodySemiBold,
    fontSize: 12,
    color: KAMUI_NIGHTFALL.colors.lavender,
  },
});
