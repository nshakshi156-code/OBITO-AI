import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { GlassCard } from '@/components/cards';
import { EmptyState, ErrorMessage, PrimaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import {
  MissionPreferences,
  missionsService,
  StudyMission,
} from '@/services/api/missionsService';

export interface SmartSchedulerViewProps {
  missions: StudyMission[];
  preferences: MissionPreferences;
  onMissionUpdated: (mission: StudyMission) => void;
  onPreferencesUpdated: (prefs: MissionPreferences) => void;
  onStartFocus: (mission: StudyMission) => void;
}

type CalendarMode = 'daily' | 'weekly' | 'monthly';

const TIME_SLOTS = ['07:00', '09:00', '11:00', '14:00', '16:00', '17:30', '19:00', '20:30'];

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDays(baseIso: string, delta: number): string {
  const d = new Date(`${baseIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export function SmartSchedulerView({
  missions,
  preferences,
  onMissionUpdated,
  onPreferencesUpdated,
  onStartFocus,
}: SmartSchedulerViewProps) {
  const [today] = useState(() => isoDate(new Date()));
  const [selectedDate, setSelectedDate] = useState(today);
  const [mode, setMode] = useState<CalendarMode>('daily');
  const [draggingMissionId, setDraggingMissionId] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [breakInterval, setBreakInterval] = useState(preferences.breakIntervalMinutes);
  const [breakDuration, setBreakDuration] = useState(preferences.breakDurationMinutes);

  const dayMissions = useMemo(
    () =>
      missions
        .filter((m) => m.dueDate === selectedDate)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [missions, selectedDate]
  );

  const weekDates = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(selectedDate, i)),
    [selectedDate]
  );

  const monthDays = useMemo(() => {
    const [yStr, mStr] = selectedDate.split('-');
    const year = Number(yStr);
    const month = Number(mStr) - 1;
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return Array.from({ length: daysInMonth }, (_, i) => {
      const dayNum = i + 1;
      const d = `${yStr}-${mStr}-${String(dayNum).padStart(2, '0')}`;
      const count = missions.filter((m) => m.dueDate === d).length;
      return { date: d, dayNum, count };
    });
  }, [missions, selectedDate]);

  const handleAssignSlot = async (missionId: string, targetDate: string, targetTime: string) => {
    setErrorText(null);
    try {
      const res = await missionsService.rescheduleMission(missionId, targetDate, targetTime);
      onMissionUpdated(res.mission);
      setDraggingMissionId(null);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to reschedule mission.');
    }
  };

  const handleSaveBreakSettings = async () => {
    setErrorText(null);
    try {
      const res = await missionsService.updatePreferences({
        breakIntervalMinutes: breakInterval,
        breakDurationMinutes: breakDuration,
      });
      onPreferencesUpdated(res.preferences);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to save break settings.');
    }
  };

  const draggingMission = missions.find((m) => m.id === draggingMissionId) ?? null;

  return (
    <View style={styles.container}>
      <View style={styles.modeRow}>
        {(['daily', 'weekly', 'monthly'] as const).map((m) => (
          <Pressable
            key={m}
            onPress={() => setMode(m)}
            style={[styles.modeBtn, mode === m && styles.modeBtnActive]}
          >
            <Text style={styles.modeText}>
              {m === 'daily' ? 'Daily Timetable' : m === 'weekly' ? 'Weekly View' : 'Monthly Calendar'}
            </Text>
          </Pressable>
        ))}
      </View>

      {errorText ? <ErrorMessage message={errorText} /> : null}

      {draggingMission ? (
        <GlassCard style={styles.dragBanner}>
          <Text style={styles.dragBannerText}>
            Moving &quot;{draggingMission.title}&quot; — tap any time slot below to drop it (overlap protection active).
          </Text>
          <Pressable onPress={() => setDraggingMissionId(null)}>
            <Text style={styles.cancelDrag}>Cancel</Text>
          </Pressable>
        </GlassCard>
      ) : null}

      {mode === 'daily' ? (
        <GlassCard style={styles.card}>
          <View style={styles.dateNav}>
            <Pressable onPress={() => setSelectedDate((d) => addDays(d, -1))} style={styles.navIcon}>
              <Ionicons name="chevron-back" size={18} color={THEME.colors.textPrimary} />
            </Pressable>
            <Text style={styles.dateTitle}>{selectedDate}</Text>
            <Pressable onPress={() => setSelectedDate((d) => addDays(d, 1))} style={styles.navIcon}>
              <Ionicons name="chevron-forward" size={18} color={THEME.colors.textPrimary} />
            </Pressable>
          </View>

          {dayMissions.length === 0 ? (
            <EmptyState
              title="No Missions Scheduled"
              description="Create a mission or move an existing one into a time slot below."
            />
          ) : (
            <View style={{ gap: 8 }}>
              {dayMissions.map((m) => (
                <View key={m.id} style={styles.slotCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.slotTime}>
                      {m.startTime} – {m.endTime} ({m.durationMinutes}m)
                    </Text>
                    <Text style={styles.slotTitle}>{m.title}</Text>
                    <Text style={styles.slotMeta}>
                      {m.subject} • {m.status.toUpperCase()}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => setDraggingMissionId(m.id)}
                    style={styles.moveBtn}
                  >
                    <Ionicons name="move-outline" size={16} color={THEME.colors.purpleGlow} />
                  </Pressable>
                  <Pressable
                    onPress={() => void handleAssignSlot(m.id, addDays(m.dueDate, 1), m.startTime)}
                    style={styles.moveBtn}
                  >
                    <Ionicons name="arrow-redo-outline" size={16} color={THEME.colors.textSecondary} />
                  </Pressable>
                  <Pressable onPress={() => onStartFocus(m)} style={styles.focusMiniBtn}>
                    <Ionicons name="play" size={14} color={THEME.colors.textPrimary} />
                  </Pressable>
                </View>
              ))}
            </View>
          )}

          <Text style={styles.slotPickerTitle}>Drop / Quick Time Slots for {selectedDate}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {TIME_SLOTS.map((slot) => (
              <Pressable
                key={slot}
                onPress={() => {
                  if (draggingMission) {
                    void handleAssignSlot(draggingMission.id, selectedDate, slot);
                  }
                }}
                style={[
                  styles.timePill,
                  draggingMission ? styles.timePillReady : undefined,
                ]}
              >
                <Text style={styles.timePillText}>{slot}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </GlassCard>
      ) : null}

      {mode === 'weekly' ? (
        <View style={{ gap: 10 }}>
          {weekDates.map((d) => {
            const list = missions
              .filter((m) => m.dueDate === d)
              .sort((a, b) => a.startTime.localeCompare(b.startTime));
            return (
              <GlassCard key={d} style={styles.weekCard}>
                <View style={styles.weekHeader}>
                  <Text style={styles.weekDate}>{d}</Text>
                  <Text style={styles.weekCount}>{list.length} missions</Text>
                </View>
                {list.length === 0 ? (
                  <Text style={styles.weekEmpty}>Open day — ideal for rest or catch-up.</Text>
                ) : (
                  list.map((m) => (
                    <Text key={m.id} style={styles.weekItem}>
                      • {m.startTime}–{m.endTime}: {m.title} ({m.subject})
                    </Text>
                  ))
                )}
              </GlassCard>
            );
          })}
        </View>
      ) : null}

      {mode === 'monthly' ? (
        <GlassCard style={styles.card}>
          <Text style={styles.dateTitle}>{selectedDate.slice(0, 7)} Study Calendar</Text>
          <View style={styles.calendarGrid}>
            {monthDays.map((cell) => {
              const isSelected = cell.date === selectedDate;
              return (
                <Pressable
                  key={cell.date}
                  onPress={() => {
                    setSelectedDate(cell.date);
                    setMode('daily');
                  }}
                  style={[styles.calCell, isSelected && styles.calCellSelected]}
                >
                  <Text style={styles.calDay}>{cell.dayNum}</Text>
                  {cell.count > 0 ? <View style={styles.calDot} /> : null}
                </Pressable>
              );
            })}
          </View>
        </GlassCard>
      ) : null}

      {/* Break Reminder Settings */}
      <GlassCard style={styles.card}>
        <Text style={styles.slotPickerTitle}>BREAK REMINDERS</Text>
        <Text style={styles.slotMeta}>
          Suggest a {breakDuration}-minute break every {breakInterval} minutes of focused study.
        </Text>
        <View style={styles.breakRow}>
          {[20, 25, 45].map((val) => (
            <Pressable
              key={val}
              onPress={() => setBreakInterval(val)}
              style={[styles.timePill, breakInterval === val && styles.timePillReady]}
            >
              <Text style={styles.timePillText}>Every {val}m</Text>
            </Pressable>
          ))}
          {[5, 10].map((val) => (
            <Pressable
              key={`brk-${val}`}
              onPress={() => setBreakDuration(val)}
              style={[styles.timePill, breakDuration === val && styles.timePillReady]}
            >
              <Text style={styles.timePillText}>{val}m break</Text>
            </Pressable>
          ))}
        </View>
        <PrimaryButton title="Save Break Reminder" onPress={() => void handleSaveBreakSettings()} />
      </GlassCard>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  modeRow: { flexDirection: 'row', gap: 6 },
  modeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
  },
  modeBtnActive: {
    backgroundColor: THEME.colors.crimsonMuted,
    borderColor: THEME.colors.crimsonGlow,
  },
  modeText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  dragBanner: {
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderColor: THEME.colors.purpleGlow,
  },
  dragBannerText: { flex: 1, color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  cancelDrag: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  card: { padding: 14, gap: 10 },
  dateNav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  navIcon: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
  },
  dateTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.md },
  slotCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  slotTime: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 11 },
  slotTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.bodySemiBold, fontSize: THEME.fontSizes.sm },
  slotMeta: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  moveBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
  },
  focusMiniBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: THEME.colors.crimson,
  },
  slotPickerTitle: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 11, marginTop: 4 },
  timePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 6,
  },
  timePillReady: {
    borderColor: THEME.colors.purpleGlow,
    backgroundColor: THEME.colors.purpleMuted,
  },
  timePillText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  weekCard: { padding: 12, gap: 6 },
  weekHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  weekDate: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.sm },
  weekCount: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  weekEmpty: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  weekItem: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  calCell: {
    width: '13%',
    aspectRatio: 1,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  calCellSelected: {
    borderColor: THEME.colors.crimsonGlow,
    backgroundColor: THEME.colors.crimsonMuted,
  },
  calDay: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  calDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: THEME.colors.purpleGlow,
    marginTop: 2,
  },
  breakRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
