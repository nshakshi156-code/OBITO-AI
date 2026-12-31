import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';

import { LoadingAnimation } from '@/components/animations';
import { GlassCard } from '@/components/cards';
import { EmptyState, ErrorMessage, PrimaryButton, RichAiMessageText } from '@/components/common';
import { THEME } from '@/constants/theme';
import { aiService } from '@/services/api/aiService';
import {
  CurriculumSourceOption,
  ScrollNote,
  ScrollSummary,
  scrollsService,
  SummaryType,
} from '@/services/api/scrollsService';

export interface ScrollsSummaryViewProps {
  summaries: ScrollSummary[];
  notes: ScrollNote[];
  curriculumSources: CurriculumSourceOption[];
  defaultLanguage: string;
  onSummaryCreated: (summary: ScrollSummary) => void;
}

const SUMMARY_TYPES: { id: SummaryType; label: string }[] = [
  { id: 'short', label: 'Short Summary' },
  { id: 'detailed', label: 'Detailed Summary' },
  { id: 'chapter', label: 'Chapter-wise' },
  { id: 'exam', label: 'Exam-Focused' },
  { id: 'important_points', label: 'Important Points' },
  { id: 'definitions', label: 'Key Definitions' },
  { id: 'formula_sheet', label: 'Formula Sheet' },
  { id: 'revision_notes', label: 'Revision Notes' },
];

const LANGUAGES = ['English', 'Tamil', 'Hindi'];

export function ScrollsSummaryView({
  summaries,
  notes,
  curriculumSources,
  defaultLanguage,
  onSummaryCreated,
}: ScrollsSummaryViewProps) {
  const [sourceMode, setSourceMode] = useState<'curriculum' | 'note' | 'document'>(
    curriculumSources.length > 0 ? 'curriculum' : 'note'
  );
  const [selectedCurriculumId, setSelectedCurriculumId] = useState<string>(
    curriculumSources[0]?.id ?? ''
  );
  const [selectedNoteId, setSelectedNoteId] = useState<string>(notes[0]?.id ?? '');
  const [uploadedDoc, setUploadedDoc] = useState<{ name: string; text: string } | null>(null);

  const [summaryType, setSummaryType] = useState<SummaryType>('short');
  const [language, setLanguage] = useState<string>(defaultLanguage || 'English');
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const handleUploadDocument = async () => {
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
      setErrorText(err instanceof Error ? err.message : 'Unable to extract document text.');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async () => {
    setErrorText(null);
    if (sourceMode === 'curriculum' && !selectedCurriculumId) {
      setErrorText('Select a verified curriculum topic first.');
      return;
    }
    if (sourceMode === 'note' && !selectedNoteId) {
      setErrorText('Create or select a saved note first.');
      return;
    }
    if (sourceMode === 'document' && !uploadedDoc) {
      setErrorText('Upload a PDF or text document first.');
      return;
    }

    setLoading(true);
    try {
      const res = await scrollsService.generateSummary({
        summaryType,
        language,
        curriculumId: sourceMode === 'curriculum' ? selectedCurriculumId : undefined,
        noteId: sourceMode === 'note' ? selectedNoteId : undefined,
        documentText: sourceMode === 'document' ? uploadedDoc?.text : undefined,
        documentName: sourceMode === 'document' ? uploadedDoc?.name : undefined,
      });
      onSummaryCreated(res.summary);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Summary generation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <GlassCard style={styles.card}>
        <Text style={styles.sectionLabel}>1. CHOOSE SOURCE MATERIAL</Text>
        <View style={styles.modeRow}>
          {(['curriculum', 'note', 'document'] as const).map((mode) => (
            <Pressable
              key={mode}
              onPress={() => setSourceMode(mode)}
              style={[styles.modeChip, sourceMode === mode && styles.modeChipActive]}
            >
              <Text style={styles.modeChipText}>
                {mode === 'curriculum' ? 'Curriculum' : mode === 'note' ? 'My Note' : 'Upload Doc'}
              </Text>
            </Pressable>
          ))}
        </View>

        {sourceMode === 'curriculum' ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontalList}>
            {curriculumSources.map((src) => (
              <Pressable
                key={src.id}
                onPress={() => setSelectedCurriculumId(src.id)}
                style={[styles.sourceCard, selectedCurriculumId === src.id && styles.sourceCardActive]}
              >
                <Text numberOfLines={2} style={styles.sourceTitle}>
                  {src.label}
                </Text>
                <Text style={styles.sourceMeta}>
                  {src.grade} • {src.subject}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        {sourceMode === 'note' ? (
          notes.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontalList}>
              {notes.map((n) => (
                <Pressable
                  key={n.id}
                  onPress={() => setSelectedNoteId(n.id)}
                  style={[styles.sourceCard, selectedNoteId === n.id && styles.sourceCardActive]}
                >
                  <Text numberOfLines={2} style={styles.sourceTitle}>
                    {n.title}
                  </Text>
                  <Text style={styles.sourceMeta}>
                    {n.subject} • {n.chapter}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : (
            <Text style={styles.hintText}>No notes saved yet. Create a note or choose Curriculum.</Text>
          )
        ) : null}

        {sourceMode === 'document' ? (
          <Pressable onPress={() => void handleUploadDocument()} style={styles.uploadBox}>
            <Ionicons name="cloud-upload-outline" size={20} color={THEME.colors.purpleGlow} />
            <Text style={styles.uploadText}>
              {uploadedDoc
                ? `Loaded: ${uploadedDoc.name}`
                : 'Tap to upload PDF or TXT document for grounded summary'}
            </Text>
          </Pressable>
        ) : null}

        <Text style={styles.sectionLabel}>2. SUMMARY FORMAT</Text>
        <View style={styles.wrapRow}>
          {SUMMARY_TYPES.map((st) => (
            <Pressable
              key={st.id}
              onPress={() => setSummaryType(st.id)}
              style={[styles.typeChip, summaryType === st.id && styles.typeChipActive]}
            >
              <Text style={styles.typeChipText}>{st.label}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.langRow}>
          <Text style={styles.sectionLabel}>LANGUAGE:</Text>
          {LANGUAGES.map((lang) => (
            <Pressable
              key={lang}
              onPress={() => setLanguage(lang)}
              style={[styles.langChip, language === lang && styles.langChipActive]}
            >
              <Text style={styles.langText}>{lang}</Text>
            </Pressable>
          ))}
        </View>

        {errorText ? <ErrorMessage message={errorText} /> : null}

        {loading ? (
          <LoadingAnimation label="Forging Sharingan AI Summary..." />
        ) : (
          <PrimaryButton title="Generate AI Summary" onPress={() => void handleGenerate()} />
        )}
      </GlassCard>

      {summaries.length === 0 ? (
        <EmptyState
          title="No AI Summaries Yet"
          description="Select a curriculum topic, note, or uploaded PDF above to generate grounded study summaries."
        />
      ) : (
        summaries.map((sum) => (
          <GlassCard key={sum.id} style={styles.summaryCard}>
            <View style={styles.summaryHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.summaryTitle}>{sum.title}</Text>
                <Text style={styles.summaryMeta}>
                  {sum.sourceLabel} • {sum.grade} • {sum.subject}
                </Text>
              </View>
              <Pressable
                onPress={() => void Share.share({ message: `${sum.title}\n\n${sum.content}` })}
                hitSlop={8}
              >
                <Ionicons name="share-outline" size={18} color={THEME.colors.textSecondary} />
              </Pressable>
            </View>
            <RichAiMessageText content={sum.content} />
          </GlassCard>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  card: { padding: 14, gap: 12 },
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
  modeChipText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: THEME.fontSizes.xs,
  },
  horizontalList: { maxHeight: 82 },
  sourceCard: {
    width: 190,
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 8,
    justifyContent: 'space-between',
  },
  sourceCardActive: {
    borderColor: THEME.colors.purpleGlow,
    backgroundColor: THEME.colors.purpleMuted,
  },
  sourceTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.bodySemiBold,
    fontSize: THEME.fontSizes.xs,
  },
  sourceMeta: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10, marginTop: 4 },
  hintText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  uploadBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: THEME.colors.purpleBorder,
    backgroundColor: THEME.colors.purpleMuted,
  },
  uploadText: {
    flex: 1,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: THEME.fontSizes.xs,
  },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  typeChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  typeChipActive: {
    backgroundColor: THEME.colors.purpleMuted,
    borderColor: THEME.colors.purpleGlow,
  },
  typeChipText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.bodyMedium,
    fontSize: THEME.fontSizes.xs,
  },
  langRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  langChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  langChipActive: {
    backgroundColor: THEME.colors.crimsonMuted,
    borderColor: THEME.colors.crimsonGlow,
  },
  langText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  summaryCard: { padding: 14, gap: 10 },
  summaryHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  summaryTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: THEME.fontSizes.md,
  },
  summaryMeta: {
    color: THEME.colors.textMuted,
    fontFamily: THEME.fonts.body,
    fontSize: THEME.fontSizes.xs,
    marginTop: 2,
  },
});
