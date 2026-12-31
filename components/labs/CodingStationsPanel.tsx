import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { GlassCard } from '@/components/cards';
import { PrimaryButton, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import type { SupportedLanguage } from '@/services/api/trainingGroundService';

export type CodingStationId = 'missions' | 'mentor' | 'concepts';

export interface CodingStationsPanelProps {
  supportedRuntimes: Record<SupportedLanguage, boolean>;
  onSaveReport: (
    experimentId: string,
    title: string,
    stateJson: Record<string, unknown>,
    resultsJson: Record<string, unknown>,
    reportText: string
  ) => void;
  onUpdateAiContext: (name: string, summary: string) => void;
}

const CODING_MISSIONS = [
  {
    id: 'm-beginner',
    level: 'BEGINNER',
    lang: 'javascript',
    title: 'Hello Shinobi Function',
    prompt: 'Write a function greet(name) that returns "Welcome, <name>!".',
    snippet: 'function greet(name) {\n  return `Welcome, ${name}!`;\n}\nconsole.log(greet("Shinobi"));',
  },
  {
    id: 'm-intermediate',
    level: 'INTERMEDIATE',
    lang: 'python',
    title: 'Even Number Filter',
    prompt: 'Filter even numbers from [1..10] using a loop or list comprehension.',
    snippet: 'nums = list(range(1, 11))\nevens = [n for n in nums if n % 2 == 0]\nprint(evens)',
  },
  {
    id: 'm-debug',
    level: 'DEBUGGING',
    lang: 'javascript',
    title: 'Fix Off-by-One Loop',
    prompt: 'Spot why `for (let i = 0; i <= arr.length; i++)` prints `undefined` on the last step.',
    snippet: 'const arr = [10, 20, 30];\n// Bug: <= reads past index 2\nfor (let i = 0; i < arr.length; i++) {\n  console.log(arr[i]);\n}',
  },
  {
    id: 'm-algo',
    level: 'ALGORITHM',
    lang: 'python',
    title: 'Linear Search O(n)',
    prompt: 'Find the index of a target element in an unsorted list, returning -1 if missing.',
    snippet: 'def linear_search(arr, target):\n    for idx, val in enumerate(arr):\n        if val == target:\n            return idx\n    return -1',
  },
];

const CONCEPTS = [
  { title: 'Time Complexity O(n)', body: 'Work grows linearly with input size (e.g., scanning every element in an array once).' },
  { title: 'Pure Functions', body: 'Same input always returns the same output with zero hidden side effects.' },
  { title: 'Sandboxed Execution', body: 'Preview HTML/CSS/JS and server runs execute with timeouts and zero unrestricted device access.' },
];

export function CodingStationsPanel({
  supportedRuntimes,
  onSaveReport,
  onUpdateAiContext,
}: CodingStationsPanelProps) {
  const [station, setStation] = useState<CodingStationId>('missions');
  const [selectedMission, setSelectedMission] = useState(CODING_MISSIONS[0]);
  const [completedIds, setCompletedIds] = useState<string[]>([]);

  const toggleCompleted = (id: string) => {
    setCompletedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        {(
          [
            { id: 'missions', label: 'Coding Missions', icon: 'flag-outline' },
            { id: 'mentor', label: 'AI Code Mentor', icon: 'sparkles-outline' },
            { id: 'concepts', label: 'CS Concepts', icon: 'layers-outline' },
          ] as const
        ).map((s) => (
          <Pressable
            key={s.id}
            onPress={() => setStation(s.id)}
            style={[styles.stationChip, station === s.id && styles.stationChipActive]}
            accessibilityRole="button"
          >
            <Ionicons name={s.icon} size={14} color={THEME.colors.textPrimary} />
            <Text style={styles.stationText}>{s.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <GlassCard style={styles.card}>
        <View style={styles.headerRow}>
          <Text style={styles.eyebrow}>KAMUI DIMENSION • PROGRAMMING ACADEMY</Text>
          <Pressable
            onPress={() => router.push('/modules/forge-mode')}
            style={styles.forgeLink}
            accessibilityRole="button"
          >
            <Text style={styles.forgeLinkText}>Open Forge Mode →</Text>
          </Pressable>
        </View>

        <Text style={styles.runtimeText}>
          Runtimes: JS {supportedRuntimes.javascript ? '✓' : '—'} • Python {supportedRuntimes.python ? '✓' : '—'} • HTML/CSS {supportedRuntimes.html ? '✓' : '—'}
        </Text>

        {station === 'missions' ? (
          <View style={styles.section}>
            <View style={styles.wrapRow}>
              {CODING_MISSIONS.map((m) => (
                <Pressable
                  key={m.id}
                  onPress={() => setSelectedMission(m)}
                  style={[styles.miniChip, selectedMission.id === m.id && styles.miniChipActive]}
                >
                  <Text style={styles.miniChipText}>
                    {completedIds.includes(m.id) ? '✓ ' : ''}{m.level}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.infoBox}>
              <Text style={styles.bigTitle}>{selectedMission.title}</Text>
              <Text style={styles.bodyText}>{selectedMission.prompt}</Text>
              <View style={styles.codeBlock}>
                <Text style={styles.codeText}>{selectedMission.snippet}</Text>
              </View>
            </View>
            <View style={styles.btnRow}>
              <SecondaryButton
                title={completedIds.includes(selectedMission.id) ? 'Completed ✓' : 'Mark Complete'}
                onPress={() => toggleCompleted(selectedMission.id)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title="Save Mission"
                onPress={() =>
                  onSaveReport(
                    selectedMission.id,
                    `Coding Mission: ${selectedMission.title}`,
                    { language: selectedMission.lang, code: selectedMission.snippet },
                    { completed: completedIds.includes(selectedMission.id) },
                    selectedMission.prompt
                  )
                }
                style={{ flex: 1 }}
              />
            </View>
          </View>
        ) : null}

        {station === 'mentor' ? (
          <View style={styles.section}>
            <Text style={styles.bodyText}>
              Send the active coding mission to SHARINGAN AI (AI Lab Assistant tab) for guided mentoring without blind copying.
            </Text>
            <View style={styles.btnRow}>
              <SecondaryButton
                title="Explain Code"
                onPress={() =>
                  onUpdateAiContext(
                    `Explain: ${selectedMission.title}`,
                    `Explain this ${selectedMission.lang} code step by step:\n${selectedMission.snippet}`
                  )
                }
                style={{ flex: 1 }}
              />
              <SecondaryButton
                title="Find Errors"
                onPress={() =>
                  onUpdateAiContext(
                    `Debug: ${selectedMission.title}`,
                    `Check this ${selectedMission.lang} snippet for edge cases and errors:\n${selectedMission.snippet}`
                  )
                }
                style={{ flex: 1 }}
              />
            </View>
            <PrimaryButton
              title="Suggest Improvements"
              onPress={() =>
                onUpdateAiContext(
                  `Optimize: ${selectedMission.title}`,
                  `Suggest clean improvements and complexity notes for:\n${selectedMission.snippet}`
                )
              }
            />
          </View>
        ) : null}

        {station === 'concepts' ? (
          <View style={styles.section}>
            {CONCEPTS.map((c) => (
              <View key={c.title} style={styles.infoBox}>
                <Text style={styles.highlightText}>{c.title}</Text>
                <Text style={styles.bodyText}>{c.body}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <Text style={styles.disclaimerText}>
          Isolated sandbox execution below — strict runtime limits, no unrestricted device access.
        </Text>
      </GlassCard>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  strip: { maxHeight: 40 },
  stationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 8,
  },
  stationChipActive: { backgroundColor: THEME.colors.purpleMuted, borderColor: THEME.colors.purpleGlow },
  stationText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  card: { padding: 14, gap: 10 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  eyebrow: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 1 },
  forgeLink: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: THEME.colors.crimsonMuted,
    borderWidth: 1,
    borderColor: THEME.colors.crimsonBorder,
  },
  forgeLinkText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
  runtimeText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10 },
  section: { gap: 10 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  miniChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  miniChipActive: { borderColor: THEME.colors.purpleGlow, backgroundColor: THEME.colors.purpleMuted },
  miniChipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
  infoBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 6,
  },
  bigTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.sm },
  bodyText: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  highlightText: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.nav, fontSize: 11 },
  codeBlock: {
    padding: 10,
    borderRadius: 8,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
  },
  codeText: { color: THEME.colors.cyan, fontFamily: 'monospace', fontSize: 11, lineHeight: 16 },
  disclaimerText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10 },
  btnRow: { flexDirection: 'row', gap: 8 },
});
