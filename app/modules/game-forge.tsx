import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { GlassCard } from '@/components/cards';
import { ErrorMessage, PrimaryButton, ScreenContainer, SecondaryButton } from '@/components/common';
import { KamuiCinematicBackground } from '@/components/animations';
import { GameCatalogStrip } from '@/components/game-forge/GameCatalogStrip';
import { GameAnalyticsPanel } from '@/components/game-forge/GameAnalyticsPanel';
import { GameBattleLobbyPanel } from '@/components/game-forge/GameBattleLobbyPanel';
import { GameForgeGeneratorPanel } from '@/components/game-forge/GameForgeGeneratorPanel';
import { GamePersonalizationPanel } from '@/components/game-forge/GamePersonalizationPanel';
import { GameWorldMapPanel } from '@/components/game-forge/GameWorldMapPanel';
import { VisualLearningStudioPanel } from '@/components/game-forge/VisualLearningStudioPanel';
import type { GameAttemptRecord } from '@/services/game-forge/gameAnalyticsEngine';
import { THEME } from '@/constants/theme';
import {
  gameForgeApi,
  type GameForgeDocument,
} from '@/services/api/gameForgeService';
import { gameForgePersistence } from '@/services/firebase/gameForgePersistence';

export default function ShinobiGameForgeScreen() {
  const [documents, setDocuments] = useState<GameForgeDocument[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [selectedChapterIds, setSelectedChapterIds] = useState<string[]>([]);
  const [attemptRecords, setAttemptRecords] = useState<GameAttemptRecord[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteText, setPasteText] = useState('');

  useEffect(() => {
    let active = true;
    gameForgePersistence.listAttempts().then((saved) => {
      if (active && saved.length > 0) {
        setAttemptRecords(saved);
      }
    });
    gameForgeApi
      .listDocuments()
      .then((list) => {
        if (!active) return;
        setDocuments(list);
        setSelectedDocId((prev) => prev ?? list[0]?.id ?? null);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(err instanceof Error ? err.message : 'Unable to load document library.');
      })
      .finally(() => {
        if (active) setLoadingList(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const activeDoc = documents.find((d) => d.id === selectedDocId) ?? documents[0] ?? null;

  const handleUploadMaterial = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const pick = await DocumentPicker.getDocumentAsync({
        type: [
          'application/pdf',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          'text/plain',
          'text/markdown',
        ],
        copyToCacheDirectory: true,
      });
      if (pick.canceled || !pick.assets?.[0]) return;

      const asset = pick.assets[0];
      setBusy(true);
      const doc = await gameForgeApi.uploadFile({
        uri: asset.uri,
        name: asset.name,
        mimeType: asset.mimeType,
        file: (asset as { file?: File }).file,
      });
      setDocuments((prev) => [doc, ...prev]);
      setSelectedDocId(doc.id);
      setSelectedChapterIds(doc.chapters.map((c) => c.id));
      setStatusMessage(
        `Extracted "${doc.title}" (${doc.wordCount} words, ${doc.chapters.length} chapter(s)).`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Document extraction failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitPaste = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    if (pasteText.trim().length < 10) {
      setErrorMessage('Please paste at least 10 characters of study notes.');
      return;
    }
    setBusy(true);
    try {
      const doc = await gameForgeApi.pasteNotes(
        pasteTitle.trim() || 'Pasted Study Notes',
        pasteText.trim()
      );
      setDocuments((prev) => [doc, ...prev]);
      setSelectedDocId(doc.id);
      setSelectedChapterIds(doc.chapters.map((c) => c.id));
      setPasteTitle('');
      setPasteText('');
      setShowPasteBox(false);
      setStatusMessage(
        `Saved notes "${doc.title}" (${doc.wordCount} words, ${doc.chapters.length} chapter(s)).`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to extract pasted notes.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (docId: string) => {
    setErrorMessage(null);
    try {
      await gameForgeApi.deleteDocument(docId);
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
      if (selectedDocId === docId) setSelectedDocId(null);
      setStatusMessage('Document removed from your Game Forge library.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to delete document.');
    }
  };

  const toggleChapter = (chapterId: string) => {
    setSelectedChapterIds((prev) =>
      prev.includes(chapterId) ? prev.filter((id) => id !== chapterId) : [...prev, chapterId]
    );
  };

  return (
    <ScreenContainer>
      <KamuiCinematicBackground atmosphere="missions" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
        {/* Header */}
        <View style={styles.headerRow}>
          <Pressable
            onPress={() => router.back()}
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={20} color={THEME.colors.textPrimary} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>OBITO AI • PHASE 1</Text>
            <Text style={styles.title}>SHINOBI GAME FORGE</Text>
          </View>
        </View>

        {/* Hero Card */}
        <GlassCard style={styles.heroCard}>
          <Text style={styles.heroTitle}>Turn Study Notes Into Shinobi Quests</Text>
          <Text style={styles.heroSub}>
            Upload PDF, DOCX, PPTX, or TXT files — or paste your notes directly. We extract real text, detect chapters, and prepare them for Duolingo-style educational games.
          </Text>
          <View style={styles.btnRow}>
            <PrimaryButton
              title={busy ? 'Extracting...' : 'UPLOAD STUDY MATERIAL'}
              onPress={() => void handleUploadMaterial()}
              disabled={busy}
              icon={<Ionicons name="cloud-upload-outline" size={16} color="#fff" />}
              style={{ flex: 1 }}
            />
          </View>
          <SecondaryButton
            title={showPasteBox ? 'Close Notes Editor' : 'Paste Study Notes'}
            onPress={() => setShowPasteBox((v) => !v)}
            icon={<Ionicons name="document-text-outline" size={16} color={THEME.colors.textPrimary} />}
          />
        </GlassCard>

        {/* Status / Loading / Error */}
        {busy ? (
          <GlassCard style={styles.statusCard}>
            <ActivityIndicator color={THEME.colors.crimsonGlow} />
            <Text style={styles.statusText}>Extracting text and detecting chapters...</Text>
          </GlassCard>
        ) : null}

        {statusMessage ? (
          <GlassCard style={styles.successCard}>
            <Ionicons name="checkmark-circle" size={18} color={THEME.colors.success} />
            <Text style={styles.successText}>{statusMessage}</Text>
          </GlassCard>
        ) : null}

        {errorMessage ? <ErrorMessage message={errorMessage} /> : null}

        {/* Paste Notes Drawer */}
        {showPasteBox ? (
          <GlassCard style={styles.card}>
            <Text style={styles.sectionTitle}>PASTE STUDY NOTES</Text>
            <TextInput
              value={pasteTitle}
              onChangeText={setPasteTitle}
              placeholder="Note Title (e.g., Physics Ch. 1–2)"
              placeholderTextColor={THEME.colors.textMuted}
              style={styles.input}
            />
            <TextInput
              value={pasteText}
              onChangeText={setPasteText}
              placeholder={'Chapter 1: Force & Motion\nPaste your notes here...'}
              placeholderTextColor={THEME.colors.textMuted}
              multiline
              textAlignVertical="top"
              style={[styles.input, { minHeight: 120 }]}
            />
            <PrimaryButton
              title="Extract & Save Notes"
              onPress={() => void handleSubmitPaste()}
              disabled={busy}
            />
          </GlassCard>
        ) : null}

        {/* Uploaded Document Library */}
        <GlassCard style={styles.card}>
          <Text style={styles.sectionTitle}>STUDY MATERIAL LIBRARY ({documents.length})</Text>
          {loadingList ? (
            <ActivityIndicator color={THEME.colors.purpleGlow} />
          ) : documents.length === 0 ? (
            <Text style={styles.emptyText}>
              No study documents yet. Upload a PDF, DOCX, PPTX, TXT or paste your notes above.
            </Text>
          ) : (
            documents.map((doc) => {
              const isSelected = activeDoc?.id === doc.id;
              return (
                <Pressable
                  key={doc.id}
                  onPress={() => {
                    setSelectedDocId(doc.id);
                    setSelectedChapterIds(doc.chapters.map((c) => c.id));
                  }}
                  style={[styles.docTile, isSelected && styles.docTileActive]}
                >
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={styles.docTitle}>{doc.title}</Text>
                    <Text style={styles.docMeta}>
                      {doc.fileType.toUpperCase()} • {doc.wordCount} words • {doc.chapters.length} chapter(s)
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => void handleDelete(doc.id)}
                    style={styles.deleteBtn}
                    accessibilityLabel="Delete document"
                  >
                    <Ionicons name="trash-outline" size={16} color={THEME.colors.error} />
                  </Pressable>
                </Pressable>
              );
            })
          )}
        </GlassCard>

        {/* Extracted Preview & Chapter Selection */}
        {activeDoc ? (
          <GlassCard style={styles.card}>
            <Text style={styles.sectionTitle}>EXTRACTED PREVIEW — {activeDoc.title}</Text>
            <View style={styles.previewBox}>
              <Text style={styles.previewText}>{activeDoc.previewText}</Text>
            </View>

            <Text style={styles.sectionTitle}>
              DETECTED CHAPTERS ({selectedChapterIds.length}/{activeDoc.chapters.length} Selected)
            </Text>
            {activeDoc.chapters.map((ch) => {
              const checked = selectedChapterIds.includes(ch.id);
              return (
                <Pressable
                  key={ch.id}
                  onPress={() => toggleChapter(ch.id)}
                  style={[styles.chapterTile, checked && styles.chapterTileActive]}
                >
                  <Ionicons
                    name={checked ? 'checkbox' : 'square-outline'}
                    size={18}
                    color={checked ? THEME.colors.crimsonGlow : THEME.colors.textMuted}
                  />
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={styles.chapterTitle}>{ch.title}</Text>
                    <Text style={styles.chapterPreview} numberOfLines={2}>
                      {ch.preview}
                    </Text>
                    {ch.topics.length > 0 ? (
                      <Text style={styles.topicText}>
                        Topics: {ch.topics.join(' • ')} ({ch.wordCount} words)
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
            <Text style={styles.phaseNote}>
              Select chapters above, then generate Duolingo-style games below.
            </Text>
          </GlassCard>
        ) : null}

        {activeDoc ? (
          <>
            <GameCatalogStrip />
        <GameWorldMapPanel
              document={activeDoc}
              onRecordAttempt={(rec) => {
                setAttemptRecords((prev) => [rec, ...prev]);
                void gameForgePersistence.saveAttempt(rec);
              }}
            />
            <GameForgeGeneratorPanel
              document={activeDoc}
              selectedChapterIds={selectedChapterIds}
              onRecordAttempt={(rec) => {
                setAttemptRecords((prev) => [rec, ...prev]);
                void gameForgePersistence.saveAttempt(rec);
              }}
            />
          </>
        ) : null}

        <VisualLearningStudioPanel document={activeDoc} />
        <GamePersonalizationPanel records={attemptRecords} />
        <GameBattleLobbyPanel document={activeDoc} />
        <GameAnalyticsPanel records={attemptRecords} />
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: { padding: 16, paddingBottom: 40, gap: 14 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  eyebrow: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 1.2 },
  title: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: 20 },
  heroCard: { padding: 16, gap: 10 },
  heroTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: 17 },
  heroSub: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: 12, lineHeight: 18 },
  btnRow: { flexDirection: 'row', gap: 8 },
  card: { padding: 14, gap: 10 },
  statusCard: { padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  statusText: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.nav, fontSize: 12 },
  successCard: {
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderColor: THEME.colors.success,
  },
  successText: { color: THEME.colors.success, fontFamily: THEME.fonts.nav, fontSize: 12, flex: 1 },
  sectionTitle: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 11, letterSpacing: 0.9 },
  input: {
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: 12,
  },
  emptyText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 12 },
  docTile: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 8,
  },
  docTileActive: { borderColor: THEME.colors.crimsonGlow, backgroundColor: THEME.colors.crimsonMuted },
  docTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: 13 },
  docMeta: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10 },
  deleteBtn: { padding: 6 },
  previewBox: {
    padding: 12,
    borderRadius: 10,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  previewText: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: 12, lineHeight: 18 },
  chapterTile: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  chapterTileActive: { borderColor: THEME.colors.purpleGlow, backgroundColor: THEME.colors.purpleMuted },
  chapterTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 12 },
  chapterPreview: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: 11 },
  topicText: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.nav, fontSize: 10 },
  phaseNote: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10, fontStyle: 'italic' },
});
