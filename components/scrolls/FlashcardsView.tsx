import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import React, { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useDerivedValue, withTiming } from 'react-native-reanimated';

import { LoadingAnimation } from '@/components/animations';
import { GlassCard } from '@/components/cards';
import { EmptyState, ErrorMessage, PrimaryButton, ProgressBar, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import { aiService } from '@/services/api/aiService';
import {
  CurriculumSourceOption,
  FlashcardStatus,
  ScrollFlashcard,
  ScrollNote,
  scrollsService,
} from '@/services/api/scrollsService';

export interface FlashcardsViewProps {
  flashcards: ScrollFlashcard[];
  notes: ScrollNote[];
  curriculumSources: CurriculumSourceOption[];
  defaultLanguage: string;
  onCardsGenerated: (cards: ScrollFlashcard[]) => void;
  onCardUpdated: (card: ScrollFlashcard) => void;
}

export function FlashcardsView({
  flashcards,
  notes,
  curriculumSources,
  defaultLanguage,
  onCardsGenerated,
  onCardUpdated,
}: FlashcardsViewProps) {
  const [sourceMode, setSourceMode] = useState<'curriculum' | 'note' | 'document'>(
    curriculumSources.length > 0 ? 'curriculum' : 'note'
  );
  const [selectedCurriculumId, setSelectedCurriculumId] = useState(curriculumSources[0]?.id ?? '');
  const [selectedNoteId, setSelectedNoteId] = useState(notes[0]?.id ?? '');
  const [uploadedDoc, setUploadedDoc] = useState<{ name: string; text: string } | null>(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [shuffleOrder, setShuffleOrder] = useState<string[] | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const flipProgress = useDerivedValue(() => withTiming(flipped ? 1 : 0, { duration: 280 }), [flipped]);

  const orderedCards = useMemo(() => {
    if (!shuffleOrder) return flashcards;
    const map = new Map(flashcards.map((c) => [c.id, c]));
    const arranged = shuffleOrder.map((id) => map.get(id)).filter((c): c is ScrollFlashcard => Boolean(c));
    const extras = flashcards.filter((c) => !shuffleOrder.includes(c.id));
    return [...extras, ...arranged];
  }, [flashcards, shuffleOrder]);

  const safeIndex = orderedCards.length > 0 ? Math.min(currentIndex, orderedCards.length - 1) : 0;
  const currentCard = orderedCards[safeIndex] ?? null;

  const understoodCount = flashcards.filter((c) => c.status === 'understood').length;
  const progressRatio = flashcards.length > 0 ? understoodCount / flashcards.length : 0;

  const frontAnimStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 1000 }, { rotateY: `${interpolate(flipProgress.value, [0, 1], [0, 180])}deg` }],
    backfaceVisibility: 'hidden',
  }));

  const backAnimStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 1000 }, { rotateY: `${interpolate(flipProgress.value, [0, 1], [180, 360])}deg` }],
    backfaceVisibility: 'hidden',
  }));

  const toggleFlip = () => {
    setFlipped((prev) => !prev);
  };

  const resetFlip = () => {
    setFlipped(false);
  };

  const handleUploadDoc = async () => {
    setErrorText(null);
    const picked = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'text/plain', 'text/markdown'],
      copyToCacheDirectory: true,
    });
    if (picked.canceled || !picked.assets[0]) return;
    const asset = picked.assets[0];
    setLoading(true);
    try {
      const res = await aiService.uploadDocument({
        uri: asset.uri,
        name: asset.name,
        mimeType: asset.mimeType ?? 'application/pdf',
        webFile: Platform.OS === 'web' ? (asset.file as File | undefined) : undefined,
      });
      setUploadedDoc({ name: res.documentName, text: res.documentText });
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to upload document.');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async () => {
    setErrorText(null);
    setLoading(true);
    try {
      const res = await scrollsService.generateFlashcards({
        language: defaultLanguage || 'English',
        curriculumId: sourceMode === 'curriculum' ? selectedCurriculumId : undefined,
        noteId: sourceMode === 'note' ? selectedNoteId : undefined,
        documentText: sourceMode === 'document' ? uploadedDoc?.text : undefined,
        documentName: sourceMode === 'document' ? uploadedDoc?.name : undefined,
      });
      onCardsGenerated(res.flashcards);
      setShuffleOrder(null);
      setCurrentIndex(0);
      resetFlip();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to generate flashcards.');
    } finally {
      setLoading(false);
    }
  };

  const handleShuffle = () => {
    const ids = [...flashcards.map((c) => c.id)];
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setShuffleOrder(ids);
    setCurrentIndex(0);
    resetFlip();
  };

  const handleMarkStatus = async (status: FlashcardStatus) => {
    if (!currentCard) return;
    try {
      const res = await scrollsService.updateFlashcardStatus(currentCard.id, status);
      onCardUpdated(res.card);
      if (safeIndex < orderedCards.length - 1) {
        setCurrentIndex(safeIndex + 1);
        resetFlip();
      }
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Failed to update flashcard status.');
    }
  };

  return (
    <View style={styles.container}>
      <GlassCard style={styles.card}>
        <Text style={styles.sectionLabel}>GENERATE AI FLASHCARDS</Text>
        <View style={styles.modeRow}>
          {(['curriculum', 'note', 'document'] as const).map((mode) => (
            <Pressable
              key={mode}
              onPress={() => setSourceMode(mode)}
              style={[styles.modeChip, sourceMode === mode && styles.modeChipActive]}
            >
              <Text style={styles.modeChipText}>
                {mode === 'curriculum' ? 'Curriculum' : mode === 'note' ? 'My Note' : 'Upload PDF'}
              </Text>
            </Pressable>
          ))}
        </View>

        {sourceMode === 'curriculum' ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
            {curriculumSources.map((src) => (
              <Pressable
                key={src.id}
                onPress={() => setSelectedCurriculumId(src.id)}
                style={[styles.sourceChip, selectedCurriculumId === src.id && styles.sourceChipActive]}
              >
                <Text numberOfLines={1} style={styles.sourceChipText}>
                  {src.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        {sourceMode === 'note' ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
            {notes.map((n) => (
              <Pressable
                key={n.id}
                onPress={() => setSelectedNoteId(n.id)}
                style={[styles.sourceChip, selectedNoteId === n.id && styles.sourceChipActive]}
              >
                <Text numberOfLines={1} style={styles.sourceChipText}>
                  {n.title}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        {sourceMode === 'document' ? (
          <Pressable onPress={() => void handleUploadDoc()} style={styles.uploadBtn}>
            <Ionicons name="document-attach-outline" size={18} color={THEME.colors.purpleGlow} />
            <Text style={styles.uploadText}>
              {uploadedDoc ? uploadedDoc.name : 'Select PDF or Text File'}
            </Text>
          </Pressable>
        ) : null}

        {errorText ? <ErrorMessage message={errorText} /> : null}

        {loading ? (
          <LoadingAnimation label="Forging Flashcard Deck..." />
        ) : (
          <PrimaryButton title="Generate Flashcards" onPress={() => void handleGenerate()} />
        )}
      </GlassCard>

      {orderedCards.length === 0 ? (
        <EmptyState
          title="No Flashcards Yet"
          description="Generate flashcards from a curriculum topic, note, or PDF to start active recall training."
        />
      ) : currentCard ? (
        <GlassCard style={styles.deckCard}>
          <View style={styles.deckHeader}>
            <Text style={styles.deckCount}>
              CARD {safeIndex + 1} OF {orderedCards.length}
            </Text>
            <View style={styles.deckActions}>
              <View
                style={[
                  styles.diffBadge,
                  currentCard.difficulty === 'easy'
                    ? styles.diffEasy
                    : currentCard.difficulty === 'medium'
                      ? styles.diffMed
                      : styles.diffHard,
                ]}
              >
                <Text style={styles.diffText}>{currentCard.difficulty.toUpperCase()}</Text>
              </View>
              <Pressable onPress={handleShuffle} style={styles.shuffleBtn}>
                <Ionicons name="shuffle" size={16} color={THEME.colors.textPrimary} />
              </Pressable>
            </View>
          </View>

          <ProgressBar
            progress={progressRatio}
            label={`Mastered ${understoodCount}/${flashcards.length}`}
          />

          <Pressable onPress={toggleFlip} style={styles.flipWrapper}>
            <Animated.View style={[styles.flipFace, styles.flipFront, frontAnimStyle]}>
              <Text style={styles.faceTag}>QUESTION • TAP TO FLIP</Text>
              <Text style={styles.faceText}>{currentCard.question}</Text>
              <Text style={styles.faceMeta}>
                {currentCard.subject} • {currentCard.chapter}
              </Text>
            </Animated.View>

            <Animated.View style={[styles.flipFace, styles.flipBack, backAnimStyle]}>
              <Text style={[styles.faceTag, { color: THEME.colors.purpleGlow }]}>
                ANSWER • TAP TO FLIP BACK
              </Text>
              <Text style={styles.faceText}>{currentCard.answer}</Text>
              <Text style={styles.faceMeta}>Status: {currentCard.status.replace('_', ' ')}</Text>
            </Animated.View>
          </Pressable>

          <View style={styles.statusRow}>
            <SecondaryButton
              title="Needs Revision"
              onPress={() => void handleMarkStatus('needs_revision')}
              style={{ flex: 1 }}
            />
            <PrimaryButton
              title="Understood"
              onPress={() => void handleMarkStatus('understood')}
              style={{ flex: 1 }}
            />
          </View>

          <View style={styles.navRow}>
            <Pressable
              disabled={safeIndex === 0}
              onPress={() => {
                setCurrentIndex((i) => Math.max(0, i - 1));
                resetFlip();
              }}
              style={[styles.navBtn, safeIndex === 0 && styles.navBtnDisabled]}
            >
              <Ionicons name="chevron-back" size={18} color={THEME.colors.textPrimary} />
              <Text style={styles.navText}>Prev</Text>
            </Pressable>
            <Pressable
              disabled={safeIndex >= orderedCards.length - 1}
              onPress={() => {
                setCurrentIndex((i) => Math.min(orderedCards.length - 1, i + 1));
                resetFlip();
              }}
              style={[styles.navBtn, safeIndex >= orderedCards.length - 1 && styles.navBtnDisabled]}
            >
              <Text style={styles.navText}>Next</Text>
              <Ionicons name="chevron-forward" size={18} color={THEME.colors.textPrimary} />
            </Pressable>
          </View>
        </GlassCard>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  card: { padding: 14, gap: 10 },
  sectionLabel: {
    color: THEME.colors.crimsonGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: THEME.fontSizes.xs,
    letterSpacing: 1,
  },
  modeRow: { flexDirection: 'row', gap: 8 },
  modeChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
  },
  modeChipActive: {
    backgroundColor: THEME.colors.crimsonMuted,
    borderColor: THEME.colors.crimsonGlow,
  },
  modeChipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  strip: { maxHeight: 42 },
  sourceChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 8,
    maxWidth: 210,
  },
  sourceChipActive: {
    borderColor: THEME.colors.purpleGlow,
    backgroundColor: THEME.colors.purpleMuted,
  },
  sourceChipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    backgroundColor: THEME.colors.purpleMuted,
  },
  uploadText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  deckCard: { padding: 14, gap: 12 },
  deckHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  deckCount: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  deckActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  diffBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  diffEasy: { backgroundColor: THEME.colors.successMuted },
  diffMed: { backgroundColor: THEME.colors.warningMuted },
  diffHard: { backgroundColor: THEME.colors.crimsonMuted },
  diffText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
  shuffleBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  flipWrapper: { height: 220, position: 'relative' },
  flipFace: {
    position: 'absolute',
    inset: 0,
    borderRadius: 16,
    padding: 18,
    justifyContent: 'space-between',
    borderWidth: 1,
  },
  flipFront: {
    backgroundColor: THEME.colors.charcoal,
    borderColor: THEME.colors.crimsonBorder,
  },
  flipBack: {
    backgroundColor: '#150F26',
    borderColor: THEME.colors.purpleBorder,
  },
  faceTag: {
    color: THEME.colors.crimsonGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
    letterSpacing: 1,
  },
  faceText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.bodySemiBold,
    fontSize: THEME.fontSizes.md,
    lineHeight: 22,
  },
  faceMeta: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  statusRow: { flexDirection: 'row', gap: 8 },
  navRow: { flexDirection: 'row', justifyContent: 'space-between' },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: THEME.colors.surfaceElevated,
  },
  navBtnDisabled: { opacity: 0.4 },
  navText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
});
