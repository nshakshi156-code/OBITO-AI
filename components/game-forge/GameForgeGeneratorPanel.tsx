import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { GlassCard } from '@/components/cards';
import { ErrorMessage, PrimaryButton, SecondaryButton } from '@/components/common';
import { GameArenaPlayer } from '@/components/game-forge/GameArenaPlayer';
import type { GameAttemptRecord } from '@/services/game-forge/gameAnalyticsEngine';
import { THEME } from '@/constants/theme';
import {
  gameForgeApi,
  type GameDifficulty,
  type GameForgeDocument,
  type GameType,
  type GeneratedGame,
} from '@/services/api/gameForgeService';

const GAME_TYPES: { id: GameType; label: string }[] = [
  { id: 'mcq', label: 'MCQ Quiz' },
  { id: 'true_false', label: 'True / False' },
  { id: 'fill_blank', label: 'Fill Blanks' },
  { id: 'match', label: 'Match' },
  { id: 'flashcards', label: 'Flashcards' },
  { id: 'memory_match', label: 'Memory Match' },
  { id: 'formula', label: 'Formulas' },
  { id: 'arrange_steps', label: 'Arrange Steps' },
];

const DIFFICULTIES: GameDifficulty[] = ['easy', 'medium', 'hard'];
const COUNTS = [3, 5, 8, 10];

export function GameForgeGeneratorPanel({
  document,
  selectedChapterIds,
  onRecordAttempt,
}: {
  document: GameForgeDocument;
  selectedChapterIds: string[];
  onRecordAttempt?: (record: GameAttemptRecord) => void;
}) {
  const [gameType, setGameType] = useState<GameType>('mcq');
  const [difficulty, setDifficulty] = useState<GameDifficulty>('medium');
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [subject, setSubject] = useState('General');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [game, setGame] = useState<GeneratedGame | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [playIdx, setPlayIdx] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    setNotice(null);
    setPlayIdx(null);
    setEditMode(false);
    try {
      const res = await gameForgeApi.generateGame({
        documentId: document.id,
        chapterIds: selectedChapterIds.length > 0 ? selectedChapterIds : undefined,
        subject: subject.trim() || 'General',
        gameType,
        difficulty,
        questionCount,
      });
      setGame(res);
      setNotice(
        `Generated ${res.questions.length} ${res.difficulty} question(s) (${
          res.sourceMode === 'ai' ? 'SHARINGAN AI' : 'Source-Grounded Extractor'
        }).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Game generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!game) return;
    setSaving(true);
    setError(null);
    try {
      await gameForgeApi.saveGame(game);
      setNotice(`Saved "${game.title}" to your Game Forge account.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save game.');
    } finally {
      setSaving(false);
    }
  };

  const updateQuestionPrompt = (idx: number, prompt: string) => {
    setGame((prev) => {
      if (!prev) return prev;
      const next = [...prev.questions];
      next[idx] = { ...next[idx], prompt };
      return { ...prev, questions: next };
    });
  };

  return (
    <GlassCard style={styles.card}>
      <Text style={styles.eyebrow}>PHASE 2 • AI GAME GENERATOR</Text>
      <Text style={styles.sub}>
        Source: {document.title} ({selectedChapterIds.length || document.chapters.length} chapter(s))
      </Text>

      <TextInput
        value={subject}
        onChangeText={setSubject}
        placeholder="Subject (e.g., Physics, Biology, History)"
        placeholderTextColor={THEME.colors.textMuted}
        style={styles.input}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        {GAME_TYPES.map((t) => (
          <Pressable
            key={t.id}
            onPress={() => setGameType(t.id)}
            style={[styles.chip, gameType === t.id && styles.chipActive]}
          >
            <Text style={styles.chipText}>{t.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.row}>
        {DIFFICULTIES.map((d) => (
          <Pressable
            key={d}
            onPress={() => setDifficulty(d)}
            style={[styles.chip, { flex: 1, alignItems: 'center' }, difficulty === d && styles.chipPurple]}
          >
            <Text style={styles.chipText}>{d.toUpperCase()}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.row}>
        {COUNTS.map((c) => (
          <Pressable
            key={c}
            onPress={() => setQuestionCount(c)}
            style={[styles.chip, { flex: 1, alignItems: 'center' }, questionCount === c && styles.chipPurple]}
          >
            <Text style={styles.chipText}>{c} Qs</Text>
          </Pressable>
        ))}
      </View>

      <PrimaryButton
        title={generating ? 'Generating from Notes...' : 'AI AUTO-GENERATE'}
        onPress={() => void handleGenerate()}
        disabled={generating}
        icon={<Ionicons name="sparkles" size={16} color="#fff" />}
      />

      {generating ? <ActivityIndicator color={THEME.colors.crimsonGlow} /> : null}
      {notice ? <Text style={styles.noticeText}>{notice}</Text> : null}
      {error ? <ErrorMessage message={error} /> : null}

      {game ? (
        <View style={styles.gameBox}>
          <Text style={styles.gameTitle}>{game.title}</Text>
          <Text style={styles.meta}>
            {game.difficulty.toUpperCase()} • {game.questions.length} Items • Mode: {game.sourceMode}
          </Text>

          {/* 5 Action Buttons */}
          <View style={styles.wrapRow}>
            <SecondaryButton title="PREVIEW GAME" onPress={() => setPlayIdx(null)} />
            <SecondaryButton title="REGENERATE" onPress={() => void handleGenerate()} />
            <SecondaryButton
              title={editMode ? 'DONE EDITING' : 'EDIT QUESTIONS'}
              onPress={() => setEditMode((v) => !v)}
            />
            <SecondaryButton
              title={saving ? 'SAVING...' : 'SAVE GAME'}
              onPress={() => void handleSave()}
            />
            <PrimaryButton title="START GAME" onPress={() => setPlayIdx(0)} />
          </View>

          {/* Interactive Game Arena Player */}
          {playIdx !== null ? (
            <GameArenaPlayer
              game={game}
              onExit={() => setPlayIdx(null)}
              onRecordAttempt={onRecordAttempt}
            />
          ) : (
            game.questions.map((q, idx) => (
              <View key={q.id} style={styles.qCard}>
                <Text style={styles.meta}>
                  Q{idx + 1} • {q.sourceChapter}
                </Text>
                {editMode ? (
                  <TextInput
                    value={q.prompt}
                    onChangeText={(txt) => updateQuestionPrompt(idx, txt)}
                    multiline
                    style={styles.input}
                  />
                ) : (
                  <Text style={styles.qPrompt}>{q.prompt}</Text>
                )}
                {q.options?.map((opt) => (
                  <Text key={opt} style={styles.optText}>  • {opt}</Text>
                ))}
                <Text style={styles.answerText}>Answer: {q.answer}</Text>
                <Text style={styles.expText}>{q.explanation}</Text>
              </View>
            ))
          )}
        </View>
      ) : null}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: 10 },
  eyebrow: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 1 },
  sub: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 11 },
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
  strip: { maxHeight: 36 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 6,
  },
  chipActive: { backgroundColor: THEME.colors.crimsonMuted, borderColor: THEME.colors.crimsonGlow },
  chipPurple: { backgroundColor: THEME.colors.purpleMuted, borderColor: THEME.colors.purpleGlow },
  chipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
  row: { flexDirection: 'row', gap: 6 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  noticeText: { color: THEME.colors.success, fontFamily: THEME.fonts.nav, fontSize: 11 },
  gameBox: { gap: 10, paddingTop: 4 },
  gameTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: 15 },
  meta: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.nav, fontSize: 10 },
  playCard: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.crimsonGlow,
    gap: 8,
  },
  qCard: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 4,
  },
  qPrompt: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.bodySemiBold, fontSize: 12 },
  optRow: { paddingVertical: 2 },
  optText: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: 11 },
  answerText: { color: THEME.colors.success, fontFamily: THEME.fonts.nav, fontSize: 11 },
  expText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10 },
});
