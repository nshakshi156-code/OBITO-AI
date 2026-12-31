import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { GlassCard } from '@/components/cards';
import { ErrorMessage, PrimaryButton, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import { apiRequest } from '@/services/api/client';
import type { GameForgeDocument } from '@/services/api/gameForgeService';

type BattleMode = '1v1' | 'group' | 'chapter' | 'revision';

interface BattleView {
  code: string;
  mode: BattleMode;
  title: string;
  status: 'waiting' | 'active' | 'finished';
  maxPlayers: number;
  questionCount: number;
  isHost: boolean;
  players: {
    displayName: string;
    score: number;
    correctCount: number;
    answeredCount: number;
    xpReward: number;
  }[];
  questions: {
    id: string;
    prompt: string;
    options?: string[];
    sourceChapter: string;
    answeredByMe: boolean;
  }[];
}

export function GameBattleLobbyPanel({ document }: { document?: GameForgeDocument | null }) {
  const [displayName, setDisplayName] = useState('Shinobi');
  const [mode, setMode] = useState<BattleMode>('1v1');
  const [joinCode, setJoinCode] = useState('');
  const [battle, setBattle] = useState<BattleView | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Sync room state every 3s while active/waiting (keyed on code & status to avoid timer churn)
  const battleCode = battle?.code ?? null;
  const battleStatus = battle?.status ?? null;
  useEffect(() => {
    if (!battleCode || !battleStatus || battleStatus === 'finished') return;
    let active = true;
    const timer = setInterval(() => {
      apiRequest<{ battle: BattleView }>(`/game-forge/battles/${encodeURIComponent(battleCode)}`)
        .then((res) => {
          if (active) setBattle(res.battle);
        })
        .catch(() => undefined);
    }, 3000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [battleCode, battleStatus]);

  const handleCreate = async () => {
    if (!document) {
      setError('Upload a study document above first.');
      return;
    }
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{ battle: BattleView }>('/game-forge/battles', {
        method: 'POST',
        body: { documentId: document.id, mode, displayName: displayName.trim() || 'Shinobi' },
      });
      setBattle(res.battle);
      setFeedback(`Room created! Share code: ${res.battle.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create battle room.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async () => {
    if (!joinCode.trim()) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{ battle: BattleView }>('/game-forge/battles/join', {
        method: 'POST',
        body: { roomCode: joinCode.trim().toUpperCase(), displayName: displayName.trim() || 'Shinobi' },
      });
      setBattle(res.battle);
      setFeedback(`Joined room ${res.battle.code}!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to join room.');
    } finally {
      setBusy(false);
    }
  };

  const handleStart = async () => {
    if (!battle) return;
    setError(null);
    try {
      const res = await apiRequest<{ battle: BattleView }>(`/game-forge/battles/${battle.code}/start`, {
        method: 'POST',
      });
      setBattle(res.battle);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start battle.');
    }
  };

  const handleAnswer = async (questionId: string, answer: string) => {
    if (!battle) return;
    setError(null);
    try {
      const res = await apiRequest<{
        outcome: { isCorrect: boolean; correctAnswer: string; explanation: string };
        battle: BattleView;
      }>(`/game-forge/battles/${battle.code}/answer`, {
        method: 'POST',
        body: { questionId, answer },
      });
      setBattle(res.battle);
      setFeedback(
        res.outcome.isCorrect
          ? 'Correct (+20 pts)!'
          : `Incorrect. Answer: ${res.outcome.correctAnswer}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit answer.');
    }
  };

  const handleRematch = async () => {
    if (!battle) return;
    setError(null);
    try {
      const res = await apiRequest<{ battle: BattleView }>(`/game-forge/battles/${battle.code}/rematch`, {
        method: 'POST',
      });
      setBattle(res.battle);
      setFeedback('Rematch started!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start rematch.');
    }
  };

  const nextQ = battle?.questions.find((q) => !q.answeredByMe);

  return (
    <GlassCard style={styles.card}>
      <Text style={styles.eyebrow}>PHASE 6 • MULTIPLAYER SHINOBI BATTLES</Text>

      {!battle ? (
        <View style={styles.col}>
          <TextInput
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="Your battle display name"
            placeholderTextColor={THEME.colors.textMuted}
            style={styles.input}
          />
          <View style={styles.row}>
            {(['1v1', 'group', 'chapter', 'revision'] as BattleMode[]).map((m) => (
              <Pressable
                key={m}
                onPress={() => setMode(m)}
                style={[styles.chip, mode === m && styles.chipActive]}
              >
                <Text style={styles.chipText}>{m.toUpperCase()}</Text>
              </Pressable>
            ))}
          </View>
          <PrimaryButton
            title={busy ? 'Creating...' : 'Create Quiz Battle'}
            onPress={() => void handleCreate()}
            disabled={busy}
          />
          <View style={styles.row}>
            <TextInput
              value={joinCode}
              onChangeText={setJoinCode}
              autoCapitalize="characters"
              placeholder="Room Code (e.g. A7K9M2)"
              placeholderTextColor={THEME.colors.textMuted}
              style={[styles.input, { flex: 1 }]}
            />
            <SecondaryButton title="Join" onPress={() => void handleJoin()} disabled={busy} />
          </View>
        </View>
      ) : (
        <View style={styles.col}>
          <View style={styles.headerRow}>
            <Text style={styles.roomCode}>ROOM: {battle.code}</Text>
            <Text style={styles.meta}>
              {battle.mode.toUpperCase()} • {battle.status.toUpperCase()}
            </Text>
          </View>

          {/* Live Scoreboard */}
          <View style={styles.boardBox}>
            {battle.players.map((p, idx) => (
              <View key={`${p.displayName}-${idx}`} style={styles.playerRow}>
                <Text style={styles.playerName}>#{idx + 1} {p.displayName}</Text>
                <Text style={styles.playerScore}>
                  {p.score} pts ({p.answeredCount}/{battle.questionCount})
                </Text>
              </View>
            ))}
          </View>

          {battle.status === 'waiting' && battle.isHost ? (
            <PrimaryButton title="Start Battle" onPress={() => void handleStart()} />
          ) : null}

          {battle.status === 'active' && nextQ ? (
            <View style={styles.qBox}>
              <Text style={styles.meta}>{nextQ.sourceChapter}</Text>
              <Text style={styles.qPrompt}>{nextQ.prompt}</Text>
              {(nextQ.options ?? []).map((opt) => (
                <Pressable
                  key={opt}
                  onPress={() => void handleAnswer(nextQ.id, opt)}
                  style={styles.optBtn}
                >
                  <Text style={styles.optText}>{opt}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          {battle.status === 'finished' ? (
            <View style={styles.row}>
              {battle.isHost ? (
                <PrimaryButton title="Rematch" onPress={() => void handleRematch()} style={{ flex: 1 }} />
              ) : null}
              <SecondaryButton title="Leave Room" onPress={() => setBattle(null)} style={{ flex: 1 }} />
            </View>
          ) : null}
        </View>
      )}

      {feedback ? <Text style={styles.feedbackText}>{feedback}</Text> : null}
      {error ? <ErrorMessage message={error} /> : null}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: 10 },
  eyebrow: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 1 },
  col: { gap: 8 },
  row: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  input: {
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: 12,
  },
  chip: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
  },
  chipActive: { backgroundColor: THEME.colors.crimsonMuted, borderColor: THEME.colors.crimsonGlow },
  chipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
  roomCode: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.displayBold, fontSize: 15, letterSpacing: 1.5 },
  meta: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.nav, fontSize: 10 },
  boardBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    gap: 5,
  },
  playerRow: { flexDirection: 'row', justifyContent: 'space-between' },
  playerName: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 12 },
  playerScore: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.nav, fontSize: 12 },
  qBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 6,
  },
  qPrompt: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.bodySemiBold, fontSize: 12 },
  optBtn: {
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    justifyContent: 'center',
  },
  optText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: 11 },
  feedbackText: { color: THEME.colors.success, fontFamily: THEME.fonts.nav, fontSize: 11 },
});
