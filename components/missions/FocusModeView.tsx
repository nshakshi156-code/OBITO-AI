import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { GlassCard, GlowingCard } from '@/components/cards';
import { EmptyState, ErrorMessage, PrimaryButton, ProgressBar, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import {
  FocusSessionRecord,
  MissionPreferences,
  missionsService,
  StudyMission,
} from '@/services/api/missionsService';

export interface FocusModeViewProps {
  missions: StudyMission[];
  activeMission: StudyMission | null;
  focusSessions: FocusSessionRecord[];
  preferences: MissionPreferences;
  onSelectMission: (mission: StudyMission | null) => void;
  onSessionRecorded: (session: FocusSessionRecord) => void;
  onCompleteMission: (missionId: string) => void;
}

const CHECKLIST_STEPS = [
  'Silence notifications & clear your desk',
  'Review key definitions or formulas first',
  'Solve core practice problems or summarize',
  'Mark difficult concepts for revision',
];

function formatTimer(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function FocusModeView({
  missions,
  activeMission,
  focusSessions,
  preferences,
  onSelectMission,
  onSessionRecorded,
  onCompleteMission,
}: FocusModeViewProps) {
  const pendingMissions = missions.filter((m) => m.status !== 'completed');
  const targetMinutes = activeMission?.durationMinutes ?? preferences.breakIntervalMinutes;

  const [secondsLeft, setSecondsLeft] = useState(targetMinutes * 60);
  const [running, setRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [breakSuggestion, setBreakSuggestion] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const id = setTimeout(() => {
      setRunning(false);
      setSecondsLeft(targetMinutes * 60);
      setElapsedSeconds(0);
      setBreakSuggestion(null);
    }, 0);
    return () => clearTimeout(id);
  }, [targetMinutes, activeMission?.id]);

  useEffect(() => {
    if (!running) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }
    intervalRef.current = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setBreakSuggestion(
            `Focus block complete! Take a ${preferences.breakDurationMinutes}-minute break, stretch, and drink water.`
          );
          return 0;
        }
        return prev - 1;
      });
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [running, preferences.breakDurationMinutes]);

  const totalSec = Math.max(1, targetMinutes * 60);
  const progress = Math.min(1, (totalSec - secondsLeft) / totalSec);

  const handleFinishSession = async (completed: boolean) => {
    setRunning(false);
    setErrorText(null);
    try {
      const res = await missionsService.recordFocusSession({
        missionId: activeMission?.id ?? null,
        missionTitle: activeMission?.title ?? 'Free Shinobi Focus Block',
        durationMinutes: targetMinutes,
        actualSeconds: Math.max(elapsedSeconds, completed ? totalSec : elapsedSeconds),
        completed,
      });
      onSessionRecorded(res.session);
      if (completed) {
        setBreakSuggestion(
          `Great focus! Suggested break: ${preferences.breakDurationMinutes} minutes before your next mission.`
        );
      }
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to save focus session.');
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        <Pressable
          onPress={() => onSelectMission(null)}
          style={[styles.missionChip, !activeMission && styles.missionChipActive]}
        >
          <Text style={styles.missionChipText}>Free Focus ({preferences.breakIntervalMinutes}m)</Text>
        </Pressable>
        {pendingMissions.map((m) => (
          <Pressable
            key={m.id}
            onPress={() => onSelectMission(m)}
            style={[styles.missionChip, activeMission?.id === m.id && styles.missionChipActive]}
          >
            <Text numberOfLines={1} style={styles.missionChipText}>
              {m.title} ({m.durationMinutes}m)
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <GlowingCard style={styles.timerCard}>
        <Text style={styles.timerLabel}>
          {activeMission ? activeMission.title : 'SHINOBI FOCUS CHAMBER'}
        </Text>
        <Text style={styles.timerDisplay}>{formatTimer(secondsLeft)}</Text>
        <ProgressBar progress={progress} label={`${Math.round(progress * 100)}% completed`} />

        {breakSuggestion ? (
          <View style={styles.breakBox}>
            <Ionicons name="cafe-outline" size={16} color={THEME.colors.gold} />
            <Text style={styles.breakText}>{breakSuggestion}</Text>
          </View>
        ) : null}

        {errorText ? <ErrorMessage message={errorText} /> : null}

        <View style={styles.controlsRow}>
          <PrimaryButton
            title={running ? 'Pause' : elapsedSeconds > 0 ? 'Resume' : 'Start Focus'}
            onPress={() => setRunning((r) => !r)}
            style={{ flex: 1 }}
          />
          <SecondaryButton
            title="Reset"
            onPress={() => {
              setRunning(false);
              setSecondsLeft(targetMinutes * 60);
              setElapsedSeconds(0);
              setBreakSuggestion(null);
            }}
          />
        </View>

        <View style={styles.controlsRow}>
          <SecondaryButton
            title="Save & End Session"
            onPress={() => void handleFinishSession(secondsLeft === 0 || elapsedSeconds >= 60)}
            style={{ flex: 1 }}
          />
          {activeMission && activeMission.status !== 'completed' ? (
            <PrimaryButton
              title="Complete Mission"
              onPress={() => {
                void handleFinishSession(true);
                onCompleteMission(activeMission.id);
              }}
              style={{ flex: 1 }}
            />
          ) : null}
        </View>
      </GlowingCard>

      {/* Mission Checklist */}
      <GlassCard style={styles.card}>
        <Text style={styles.sectionLabel}>FOCUS CHECKLIST</Text>
        {CHECKLIST_STEPS.map((step, idx) => {
          const checked = Boolean(checkedSteps[idx]);
          return (
            <Pressable
              key={step}
              onPress={() => setCheckedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }))}
              style={styles.checkRow}
            >
              <Ionicons
                name={checked ? 'checkbox' : 'square-outline'}
                size={18}
                color={checked ? THEME.colors.success : THEME.colors.textMuted}
              />
              <Text style={[styles.checkText, checked && styles.checkDone]}>{step}</Text>
            </Pressable>
          );
        })}
      </GlassCard>

      {/* Session History */}
      <GlassCard style={styles.card}>
        <Text style={styles.sectionLabel}>FOCUS SESSION HISTORY ({focusSessions.length})</Text>
        {focusSessions.length === 0 ? (
          <EmptyState
            title="No Focus Sessions Recorded"
            description="Start the timer above and save your session to track study consistency."
          />
        ) : (
          focusSessions.slice(0, 6).map((s) => (
            <View key={s.id} style={styles.historyRow}>
              <Ionicons
                name={s.completed ? 'checkmark-circle' : 'time-outline'}
                size={16}
                color={s.completed ? THEME.colors.success : THEME.colors.gold}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.historyTitle}>{s.missionTitle}</Text>
                <Text style={styles.historyMeta}>
                  {Math.max(1, Math.round(s.actualSeconds / 60))} min logged •{' '}
                  {new Date(s.endedAt).toLocaleTimeString()}
                </Text>
              </View>
            </View>
          ))
        )}
      </GlassCard>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  strip: { maxHeight: 42 },
  missionChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 8,
    maxWidth: 220,
  },
  missionChipActive: {
    backgroundColor: THEME.colors.crimsonMuted,
    borderColor: THEME.colors.crimsonGlow,
  },
  missionChipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  timerCard: { padding: 18, gap: 12, alignItems: 'stretch' },
  timerLabel: {
    color: THEME.colors.crimsonGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: THEME.fontSizes.xs,
    letterSpacing: 1,
    textAlign: 'center',
  },
  timerDisplay: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.display,
    fontSize: 44,
    textAlign: 'center',
    letterSpacing: 2,
  },
  breakBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.warningMuted,
    borderWidth: 1,
    borderColor: THEME.colors.gold,
  },
  breakText: { flex: 1, color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  controlsRow: { flexDirection: 'row', gap: 8 },
  card: { padding: 14, gap: 10 },
  sectionLabel: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 11, letterSpacing: 1 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  checkText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.sm },
  checkDone: { textDecorationLine: 'line-through', color: THEME.colors.textMuted },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
  },
  historyTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.bodySemiBold, fontSize: THEME.fontSizes.xs },
  historyMeta: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 11 },
});
