import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { FONT_FAMILIES } from '@/constants/theme';
import {
  VOICE_PROFILES,
  voiceSynthesisService,
  type CompanionVoiceProfileId,
} from '@/services/companion/voiceSynthesisService';
import { useCompanionStore } from '@/stores/useCompanionStore';
import type {
  CompanionAnimationIntensity,
  CompanionAvatarVariant,
  CompanionLanguage,
  CompanionParticleDensity,
  CompanionVoiceMode,
} from '@/types/companion.types';

export interface CompanionSettingsModalProps {
  visible: boolean;
  onClose: () => void;
  onClearHistory: () => void;
}

export function CompanionSettingsModal({
  visible,
  onClose,
  onClearHistory,
}: CompanionSettingsModalProps) {
  const s = useCompanionStore();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>OBITO LIVE Settings</Text>
            <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close settings">
              <Ionicons name="close" size={20} color="#F8FAFC" />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            <Text style={styles.section}>LANGUAGE</Text>
            <View style={styles.chipRow}>
              {(['English', 'Tamil', 'Tanglish'] as CompanionLanguage[]).map((lang) => (
                <Pressable
                  key={lang}
                  onPress={() => s.setLanguage(lang)}
                  style={[styles.chip, s.language === lang && styles.chipActive]}
                >
                  <Text style={[styles.chipText, s.language === lang && styles.chipTextActive]}>
                    {lang}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.section}>AVATAR</Text>
            <View style={styles.chipRow}>
              {(
                [
                  { id: 'obsidian-mask', label: 'Obsidian Emblem' },
                  { id: 'shinobi-portrait', label: 'Shinobi Portrait' },
                  { id: 'chibi', label: 'Chibi Shinobi' },
                ] as { id: CompanionAvatarVariant; label: string }[]
              ).map((av) => (
                <Pressable
                  key={av.id}
                  onPress={() => s.setAvatarVariant(av.id)}
                  style={[styles.chip, s.avatarVariant === av.id && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, s.avatarVariant === av.id && styles.chipTextActive]}
                  >
                    {av.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.section}>PARTICLE DENSITY</Text>
            <View style={styles.chipRow}>
              {(['low', 'medium', 'high'] as CompanionParticleDensity[]).map((d) => (
                <Pressable
                  key={d}
                  onPress={() => s.setParticleDensity(d)}
                  style={[styles.chip, s.particleDensity === d && styles.chipActive]}
                >
                  <Text style={[styles.chipText, s.particleDensity === d && styles.chipTextActive]}>
                    {d.toUpperCase()}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.section}>ANIMATION INTENSITY</Text>
            <View style={styles.chipRow}>
              {(['subtle', 'normal', 'vivid'] as CompanionAnimationIntensity[]).map((i) => (
                <Pressable
                  key={i}
                  onPress={() => s.setAnimationIntensity(i)}
                  style={[styles.chip, s.animationIntensity === i && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, s.animationIntensity === i && styles.chipTextActive]}
                  >
                    {i.toUpperCase()}
                  </Text>
                </Pressable>
              ))}
            </View>

            <ToggleRow label="Auto-Speak AI Replies" value={s.autoSpeak} onChange={s.setAutoSpeak} />
            <ToggleRow label="Background Effects" value={s.backgroundEffects} onChange={s.setBackgroundEffects} />
            <ToggleRow label="Live Subtitles" value={s.subtitlesVisible} onChange={s.setSubtitlesVisible} />
            <ToggleRow label="In-App Floating Companion" value={s.floatingEnabled} onChange={s.setFloatingEnabled} />
            <ToggleRow label="Reduced Motion" value={s.reducedMotion} onChange={s.setReducedMotion} />
            <ToggleRow label="Battery Saver Mode" value={s.batterySaver} onChange={s.setBatterySaver} />

            <Text style={styles.section}>VOICE MODE</Text>
            <View style={styles.chipRow}>
              {(
                [
                  { id: 'push-to-talk', label: 'Push to Talk' },
                  { id: 'continuous', label: 'Continuous Loop' },
                ] as { id: CompanionVoiceMode; label: string }[]
              ).map((m) => (
                <Pressable
                  key={m.id}
                  onPress={() => s.setVoiceMode(m.id)}
                  style={[styles.chip, s.voiceMode === m.id && styles.chipActive]}
                >
                  <Text style={[styles.chipText, s.voiceMode === m.id && styles.chipTextActive]}>
                    {m.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.section}>VOICE PROFILE</Text>
            <View style={styles.chipRow}>
              {(Object.keys(VOICE_PROFILES) as CompanionVoiceProfileId[]).map((pid) => {
                const profile = VOICE_PROFILES[pid];
                const active = s.voiceProfile === pid;
                return (
                  <Pressable
                    key={pid}
                    onPress={() => s.setVoiceProfile(pid)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {profile.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              onPress={() => {
                void voiceSynthesisService.speak(
                  s.language === 'Tamil'
                    ? 'வணக்கம்! நான் உங்கள் ஓபிடோ லைவ் துணை.'
                    : 'Hello! I am OBITO LIVE, ready to train with you.',
                  {
                    language: s.language,
                    profileId: s.voiceProfile,
                  }
                );
              }}
              style={[styles.dangerBtn, { borderColor: '#8B5CF6', backgroundColor: 'rgba(139,92,246,0.2)' }]}
            >
              <Ionicons name="volume-high-outline" size={16} color="#C4B5FD" />
              <Text style={[styles.dangerText, { color: '#F8FAFC' }]}>Test Voice</Text>
            </Pressable>

            <Pressable onPress={onClearHistory} style={styles.dangerBtn}>
              <Ionicons name="trash-outline" size={16} color="#FF304F" />
              <Text style={styles.dangerText}>Clear Current Conversation</Text>
            </Pressable>

            <View style={styles.futureBox}>
              <Text style={styles.section}>COMING IN PHASES 3–4 (NOT YET ACTIVE)</Text>
              <Text style={styles.futureText}>
                • Facial expression & lip-sync assets (Phase 3){'\n'}
                • Long-term personal study memory (Phase 4){'\n'}
                • Native Android offline STT requires EAS dev build
              </Text>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function ToggleRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.toggleRow}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <Switch value={value} onValueChange={onChange} />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(7, 8, 13, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '88%',
    backgroundColor: '#10121B',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(225, 29, 54, 0.45)',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(248, 250, 252, 0.1)',
  },
  title: { fontFamily: FONT_FAMILIES.displayBold, fontSize: 17, color: '#F8FAFC' },
  closeBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  body: { padding: 16, gap: 12 },
  section: { fontFamily: FONT_FAMILIES.nav, fontSize: 11, letterSpacing: 1.6, color: '#ADB5C5', marginTop: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(248, 250, 252, 0.16)',
    backgroundColor: '#181B26',
    justifyContent: 'center',
  },
  chipActive: { borderColor: '#E11D36', backgroundColor: 'rgba(225, 29, 54, 0.22)' },
  chipText: { fontFamily: FONT_FAMILIES.nav, fontSize: 11.5, color: '#ADB5C5' },
  chipTextActive: { color: '#F8FAFC' },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 },
  toggleLabel: { fontFamily: FONT_FAMILIES.bodyMedium, fontSize: 13.5, color: '#F8FAFC' },
  dangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 48, 79, 0.45)',
    backgroundColor: 'rgba(121, 11, 32, 0.25)',
    marginTop: 6,
  },
  dangerText: { fontFamily: FONT_FAMILIES.nav, fontSize: 13, color: '#FF304F' },
  futureBox: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(24, 27, 38, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.3)',
    gap: 4,
    marginTop: 4,
  },
  futureText: { fontFamily: FONT_FAMILIES.body, fontSize: 11.5, color: '#ADB5C5', lineHeight: 18 },
});
