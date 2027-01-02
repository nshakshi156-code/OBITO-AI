import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import React, { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { GlassCard } from '@/components/cards';
import { SectionTitle } from '@/components/common';
import { THEME } from '@/constants/theme';
import {
  EXPLANATION_SPEEDS,
  getAccessibleTextStyle,
  MIN_TOUCH_TARGET_DP,
  SUPPORTED_LANGUAGES,
  TEXT_SCALES,
  useAccessibilityStore,
  type AccessibleLearningMode,
} from '@/stores/useAccessibilityStore';

export function AccessibilitySettingsPanel() {
  const state = useAccessibilityStore();
  const hydrate = useAccessibilityStore((s) => s.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const previewStyle = getAccessibleTextStyle(state, 14);
  const selectedLang = SUPPORTED_LANGUAGES.find((l) => l.id === state.language) ?? SUPPORTED_LANGUAGES[0];

  const handleTestVoice = () => {
    const sample =
      state.language === 'Tamil'
        ? 'வணக்கம்! ஓபிடோ ஏஐ அணுகல் குரல் அமைப்பு செயல்படுகிறது.'
        : 'Hello Shinobi! Your Obito AI accessible voice narration is working smoothly.';
    try {
      void Speech.stop();
      Speech.speak(sample, {
        language: selectedLang.speechCode,
        rate: state.explanationSpeed,
      });
    } catch {
      // Safe fallback when speech engine is unavailable
    }
  };

  return (
    <GlassCard style={styles.card}>
      <SectionTitle title="Accessibility & Language" />

      {/* Live Preview Card */}
      <View
        style={[
          styles.previewBox,
          state.highContrast && styles.previewHighContrast,
        ]}>
        <Text style={[previewStyle, { fontWeight: '700' }]}>
          Live Reading Preview ({selectedLang.nativeLabel})
        </Text>
        <Text style={previewStyle}>
          {state.language === 'Tamil'
            ? 'படிப்படியாக எளிதாகக் கற்றுக்கொள்ளுங்கள். எழுத்து அளவு மற்றும் இடைவெளி இங்கே தெளிவாகக் காட்டப்படும்.'
            : 'Learn step by step with comfortable text size, spacing, contrast, and voice captions.'}
        </Text>
      </View>

      {/* Language Selection */}
      <Text style={styles.groupLabel}>Learning & Voice Language</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {SUPPORTED_LANGUAGES.map((lang) => {
          const active = state.language === lang.id;
          return (
            <Pressable
              key={lang.id}
              accessibilityRole="button"
              accessibilityLabel={`Select language ${lang.label}`}
              accessibilityState={{ selected: active }}
              onPress={() => state.updatePreference('language', lang.id)}
              style={[styles.chip, active && styles.chipActive]}>
              <Text style={styles.chipText}>{lang.nativeLabel}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Text Size */}
      <Text style={styles.groupLabel}>Text Size ({Math.round(state.textScale * 100)}%)</Text>
      <View style={styles.chipRow}>
        {TEXT_SCALES.map((scale) => {
          const active = state.textScale === scale;
          return (
            <Pressable
              key={scale}
              accessibilityRole="button"
              accessibilityLabel={`Set text size ${Math.round(scale * 100)} percent`}
              accessibilityState={{ selected: active }}
              onPress={() => state.updatePreference('textScale', scale)}
              style={[styles.chip, active && styles.chipActive]}>
              <Text style={styles.chipText}>{Math.round(scale * 100)}%</Text>
            </Pressable>
          );
        })}
      </View>

      {/* Explanation Speed */}
      <Text style={styles.groupLabel}>Voice & Explanation Speed ({state.explanationSpeed}x)</Text>
      <View style={styles.chipRow}>
        {EXPLANATION_SPEEDS.map((sp) => {
          const active = state.explanationSpeed === sp;
          return (
            <Pressable
              key={sp}
              accessibilityRole="button"
              accessibilityLabel={`Set explanation speed ${sp}x`}
              accessibilityState={{ selected: active }}
              onPress={() => state.updatePreference('explanationSpeed', sp)}
              style={[styles.chip, active && styles.chipActive]}>
              <Text style={styles.chipText}>{sp}x</Text>
            </Pressable>
          );
        })}
      </View>

      {/* Preferred Learning Mode */}
      <Text style={styles.groupLabel}>Default Explanation Mode</Text>
      <View style={styles.chipRow}>
        {([
          { id: 'simple', label: 'Simple' },
          { id: 'step_by_step', label: 'Step-by-Step' },
          { id: 'detailed', label: 'Detailed' },
        ] as { id: AccessibleLearningMode; label: string }[]).map((mode) => {
          const active = state.preferredLearningMode === mode.id;
          return (
            <Pressable
              key={mode.id}
              accessibilityRole="button"
              accessibilityLabel={`Default learning mode ${mode.label}`}
              accessibilityState={{ selected: active }}
              onPress={() => state.updatePreference('preferredLearningMode', mode.id)}
              style={[styles.chip, active && styles.chipActive]}>
              <Text style={styles.chipText}>{mode.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {/* Accessibility Toggles */}
      {(
        [
          ['highContrast', 'High Contrast Mode (WCAG AA+)'],
          ['dyslexiaFriendly', 'Dyslexia-Friendly Spacing'],
          ['reducedMotion', 'Reduced Motion Mode'],
          ['captionsEnabled', 'Captions & Transcripts'],
          ['voiceOutputEnabled', 'Voice Read-Aloud Output'],
          ['oneHandedMode', 'One-Handed Bottom Navigation'],
        ] as const
      ).map(([key, label]) => (
        <View key={key} style={styles.switchRow}>
          <Text style={styles.switchLabel}>{label}</Text>
          <Switch
            accessibilityLabel={label}
            value={Boolean(state[key])}
            onValueChange={(v) => state.updatePreference(key, v)}
            trackColor={{ true: '#C81E3A', false: '#334155' }}
          />
        </View>
      ))}

      <View style={styles.actionRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Test voice output"
          style={styles.voiceBtn}
          onPress={handleTestVoice}>
          <Ionicons name="volume-high-outline" size={18} color="#fff" />
          <Text style={styles.btnText}>Test Voice</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reset accessibility settings"
          style={styles.resetBtn}
          onPress={() => state.resetDefaults()}>
          <Text style={styles.btnText}>Reset</Text>
        </Pressable>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, marginBottom: 14 },
  previewBox: { padding: 12, borderRadius: 10, backgroundColor: 'rgba(11,15,26,0.9)', borderWidth: 1, borderColor: 'rgba(167,139,250,0.35)', marginBottom: 10, gap: 4 },
  previewHighContrast: { backgroundColor: '#000000', borderColor: '#FFFFFF', borderWidth: 2 },
  groupLabel: { color: '#FF6B84', fontSize: 12.5, fontWeight: '700', marginTop: 8, marginBottom: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 4 },
  chip: { minHeight: MIN_TOUCH_TARGET_DP, minWidth: MIN_TOUCH_TARGET_DP, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 14, borderRadius: 12, backgroundColor: 'rgba(30,32,48,0.9)', borderWidth: 1, borderColor: 'rgba(148,163,184,0.28)' },
  chipActive: { backgroundColor: '#C81E3A', borderColor: '#FF3B5C' },
  chipText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  switchRow: { minHeight: MIN_TOUCH_TARGET_DP, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(148,163,184,0.18)' },
  switchLabel: { color: THEME.colors.textSecondary, fontSize: 13.5, flex: 1, paddingRight: 10 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  voiceBtn: { minHeight: MIN_TOUCH_TARGET_DP, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, flex: 1, backgroundColor: '#5B21B6', borderRadius: 10 },
  resetBtn: { minHeight: MIN_TOUCH_TARGET_DP, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, backgroundColor: 'rgba(51,65,85,0.9)', borderRadius: 10 },
  btnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
});
