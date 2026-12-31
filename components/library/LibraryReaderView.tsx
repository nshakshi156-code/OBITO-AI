import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { LoadingAnimation } from '@/components/animations';
import { GlassCard } from '@/components/cards';
import {
  ErrorMessage,
  IconButton,
  PrimaryButton,
  ProgressBar,
  RichAiMessageText,
} from '@/components/common';
import { THEME } from '@/constants/theme';
import {
  libraryService,
  type LibraryAiAction,
  type LibraryAnnotation,
  type LibraryResource,
} from '@/services/api/libraryService';

export interface LibraryReaderViewProps {
  resource: LibraryResource;
  initialPage?: number;
  language: string;
  annotations: LibraryAnnotation[];
  onPageChange: (page: number) => void;
  onBookmarkPage: (page: number, label: string) => void;
  onAddAnnotation: (page: number, highlightText: string, noteText: string) => void;
  onExitReader: () => void;
}

const AI_ACTIONS: { key: LibraryAiAction; label: string }[] = [
  { key: 'summarize', label: 'Summarize Chapter' },
  { key: 'explain_paragraph', label: 'Explain Page' },
  { key: 'questions', label: 'Chapter Questions' },
  { key: 'revision_notes', label: 'Revision Notes' },
  { key: 'concepts', label: 'Important Concepts' },
  { key: 'formulas', label: 'Explain Formulas' },
  { key: 'flashcards', label: 'Create Flashcards' },
];

export function LibraryReaderView({
  resource,
  initialPage = 1,
  language,
  annotations,
  onPageChange,
  onBookmarkPage,
  onAddAnnotation,
  onExitReader,
}: LibraryReaderViewProps) {
  const totalPages = Math.max(1, resource.pages.length);
  const [pageNumber, setPageNumber] = useState(
    Math.max(1, Math.min(totalPages, initialPage))
  );
  const [fontScale, setFontScale] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);

  const [docSearch, setDocSearch] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [highlightInput, setHighlightInput] = useState('');
  const [showNoteForm, setShowNoteForm] = useState(false);

  // AI Assistant Modal
  const [aiVisible, setAiVisible] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiReply, setAiReply] = useState('');
  const [aiError, setAiError] = useState('');
  const [customAiPrompt, setCustomAiPrompt] = useState('');

  const currentPage = resource.pages.find((p) => p.pageNumber === pageNumber) ?? resource.pages[0];
  const progressPercent = Math.round((pageNumber / totalPages) * 100);
  const pageAnnotations = annotations.filter(
    (a) => a.resourceId === resource.id && a.pageNumber === pageNumber
  );

  const searchMatches = docSearch.trim()
    ? resource.pages.filter(
        (p) =>
          p.content.toLowerCase().includes(docSearch.trim().toLowerCase()) ||
          p.chapterTitle.toLowerCase().includes(docSearch.trim().toLowerCase())
      )
    : [];

  const goToPage = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setPageNumber(clamped);
    onPageChange(clamped);
  };

  const runAiAction = async (action: LibraryAiAction, customPrompt?: string) => {
    setAiError('');
    setAiBusy(true);
    try {
      const res = await libraryService.askAi(resource.id, {
        action,
        pageNumber,
        customPrompt,
        language,
      });
      setAiReply(
        res.pageReferenced
          ? `**Page ${res.pageReferenced} Reference**\n\n${res.reply}`
          : res.reply
      );
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach Sharingan AI.');
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      {/* Reader Toolbar */}
      {!fullscreen ? (
        <View style={styles.toolbar}>
          <IconButton
            icon="close"
            variant="glass"
            accessibilityLabel="Close reader"
            onPress={onExitReader}
          />
          <View style={styles.toolCenter}>
            <Text numberOfLines={1} style={styles.bookTitle}>
              {resource.title}
            </Text>
            <ProgressBar
              progress={progressPercent}
              label={`Page ${pageNumber} of ${totalPages}`}
              accent="purple"
              height={5}
            />
          </View>
          <IconButton
            icon="bookmark-outline"
            variant="crimson"
            accessibilityLabel="Bookmark page"
            onPress={() =>
              onBookmarkPage(pageNumber, currentPage?.chapterTitle || `Page ${pageNumber}`)
            }
          />
          <IconButton
            icon="sparkles-outline"
            variant="purple"
            accessibilityLabel="AI Library Assistant"
            onPress={() => setAiVisible(true)}
          />
        </View>
      ) : null}

      {/* Zoom, Search & Fullscreen Strip */}
      <View style={styles.subBar}>
        <View style={styles.zoomGroup}>
          <IconButton
            icon="remove"
            variant="glass"
            accessibilityLabel="Zoom out"
            onPress={() => setFontScale((s) => Math.max(0.85, Number((s - 0.1).toFixed(2))))}
            style={styles.miniBtn}
          />
          <Text style={styles.zoomText}>{Math.round(fontScale * 100)}%</Text>
          <IconButton
            icon="add"
            variant="glass"
            accessibilityLabel="Zoom in"
            onPress={() => setFontScale((s) => Math.min(1.6, Number((s + 0.1).toFixed(2))))}
            style={styles.miniBtn}
          />
        </View>

        <TextInput
          value={docSearch}
          onChangeText={setDocSearch}
          placeholder="Find in document..."
          placeholderTextColor={THEME.colors.textMuted}
          style={styles.docSearchInput}
        />

        <IconButton
          icon={fullscreen ? 'contract-outline' : 'expand-outline'}
          variant="glass"
          accessibilityLabel={fullscreen ? 'Exit fullscreen' : 'Fullscreen reading'}
          onPress={() => setFullscreen((f) => !f)}
          style={styles.miniBtn}
        />
      </View>

      {searchMatches.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.matchesRow}
        >
          {searchMatches.map((m) => (
            <Pressable
              key={m.pageNumber}
              onPress={() => goToPage(m.pageNumber)}
              style={styles.matchChip}
            >
              <Text style={styles.matchText}>Jump to Page {m.pageNumber}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {/* Document Page Content */}
      <ScrollView contentContainerStyle={styles.pageScroll} showsVerticalScrollIndicator={false}>
        <GlassCard style={styles.pageCard}>
          <Text style={styles.chapterTitle}>{currentPage?.chapterTitle}</Text>
          <Text
            selectable
            style={[
              styles.pageBody,
              {
                fontSize: Math.round(15 * fontScale),
                lineHeight: Math.round(24 * fontScale),
              },
            ]}
          >
            {currentPage?.content}
          </Text>
        </GlassCard>

        {/* Highlights & Personal Annotations */}
        <View style={styles.notesHeader}>
          <Text style={styles.notesTitle}>Page Notes & Highlights ({pageAnnotations.length})</Text>
          <Pressable onPress={() => setShowNoteForm((p) => !p)}>
            <Text style={styles.addNoteLink}>{showNoteForm ? 'Cancel' : '+ Add Note'}</Text>
          </Pressable>
        </View>

        {showNoteForm ? (
          <GlassCard style={styles.noteForm}>
            <TextInput
              value={highlightInput}
              onChangeText={setHighlightInput}
              placeholder="Highlighted phrase (optional)"
              placeholderTextColor={THEME.colors.textMuted}
              style={styles.noteField}
            />
            <TextInput
              value={noteInput}
              onChangeText={setNoteInput}
              placeholder="Write your personal annotation..."
              placeholderTextColor={THEME.colors.textMuted}
              multiline
              style={[styles.noteField, { minHeight: 72 }]}
            />
            <PrimaryButton
              title="Save Annotation"
              onPress={() => {
                if (!noteInput.trim()) return;
                onAddAnnotation(pageNumber, highlightInput, noteInput);
                setHighlightInput('');
                setNoteInput('');
                setShowNoteForm(false);
              }}
            />
          </GlassCard>
        ) : null}

        {pageAnnotations.map((a) => (
          <GlassCard key={a.id} style={styles.annotationCard}>
            {a.highlightText ? (
              <Text style={styles.highlightPreview}>“{a.highlightText}”</Text>
            ) : null}
            <Text style={styles.annotationBody}>{a.noteText}</Text>
          </GlassCard>
        ))}
      </ScrollView>

      {/* Bottom Page Navigation */}
      <View style={styles.pageNav}>
        <IconButton
          icon="chevron-back"
          variant="glass"
          disabled={pageNumber <= 1}
          accessibilityLabel="Previous page"
          onPress={() => goToPage(pageNumber - 1)}
        />
        <Text style={styles.pageCounter}>
          Page {pageNumber} / {totalPages}
        </Text>
        <IconButton
          icon="chevron-forward"
          variant="crimson"
          disabled={pageNumber >= totalPages}
          accessibilityLabel="Next page"
          onPress={() => goToPage(pageNumber + 1)}
        />
      </View>

      {/* AI Library Assistant Modal */}
      <Modal visible={aiVisible} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Sharingan AI Library Assistant</Text>
              <IconButton
                icon="close"
                variant="glass"
                rounded
                accessibilityLabel="Close AI assistant"
                onPress={() => setAiVisible(false)}
              />
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.aiChipsRow}
            >
              {AI_ACTIONS.map((act) => (
                <Pressable
                  key={act.key}
                  disabled={aiBusy}
                  onPress={() => void runAiAction(act.key)}
                  style={styles.aiActionChip}
                >
                  <Text style={styles.aiActionText}>{act.label}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <View style={styles.aiPromptRow}>
              <TextInput
                value={customAiPrompt}
                onChangeText={setCustomAiPrompt}
                placeholder={`Ask about Page ${pageNumber}...`}
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.aiPromptInput}
              />
              <IconButton
                icon="send"
                variant="crimson"
                rounded
                disabled={aiBusy}
                accessibilityLabel="Ask AI about page"
                onPress={() => {
                  if (!customAiPrompt.trim()) return;
                  void runAiAction('custom', customAiPrompt);
                }}
              />
            </View>

            <ScrollView contentContainerStyle={styles.aiOutputScroll}>
              {aiBusy ? (
                <LoadingAnimation size={40} label="Analyzing document content..." />
              ) : null}
              {aiError ? <ErrorMessage title="AI Assistant" message={aiError} /> : null}
              {aiReply ? (
                <GlassCard>
                  <RichAiMessageText content={aiReply} />
                </GlassCard>
              ) : !aiBusy ? (
                <Text style={styles.aiHint}>
                  Select an AI study action above or ask a question grounded in {resource.title}.
                </Text>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
    paddingHorizontal: THEME.spacing.md,
    paddingVertical: THEME.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
    backgroundColor: 'rgba(8, 7, 13, 0.92)',
  },
  toolCenter: {
    flex: 1,
    gap: 4,
  },
  bookTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 13,
  },
  subBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.xs,
    paddingHorizontal: THEME.spacing.md,
    paddingVertical: 6,
    backgroundColor: 'rgba(14, 10, 22, 0.85)',
  },
  zoomGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniBtn: {
    width: 34,
    height: 34,
  },
  zoomText: {
    color: THEME.colors.silver,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
  },
  docSearchInput: {
    flex: 1,
    height: 36,
    backgroundColor: THEME.colors.deepBlack,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    paddingHorizontal: 12,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: 12,
  },
  matchesRow: {
    paddingHorizontal: THEME.spacing.md,
    paddingVertical: 6,
    gap: 8,
  },
  matchChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.purpleMuted,
    borderWidth: 1,
    borderColor: THEME.colors.purpleGlow,
  },
  matchText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
  },
  pageScroll: {
    padding: THEME.spacing.md,
    gap: THEME.spacing.md,
    paddingBottom: THEME.spacing.xxl,
  },
  pageCard: {
    gap: THEME.spacing.sm,
  },
  chapterTitle: {
    color: THEME.colors.orangeGlow,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 15,
  },
  pageBody: {
    color: THEME.colors.textSecondary,
    fontFamily: THEME.fonts.body,
  },
  notesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  notesTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 14,
  },
  addNoteLink: {
    color: THEME.colors.crimsonGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 13,
  },
  noteForm: {
    gap: THEME.spacing.sm,
  },
  noteField: {
    backgroundColor: THEME.colors.deepBlack,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: 13,
  },
  annotationCard: {
    gap: 4,
    borderColor: THEME.colors.orangeBorder,
  },
  highlightPreview: {
    color: THEME.colors.orangeGlow,
    fontFamily: THEME.fonts.bodyMedium,
    fontSize: 12.5,
  },
  annotationBody: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: 13,
  },
  pageNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: THEME.spacing.lg,
    paddingVertical: THEME.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.border,
    backgroundColor: 'rgba(8, 7, 13, 0.94)',
  },
  pageCounter: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 14,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: THEME.colors.charcoal,
    borderTopLeftRadius: THEME.radius.xl,
    borderTopRightRadius: THEME.radius.xl,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    padding: THEME.spacing.lg,
    maxHeight: '84%',
    gap: THEME.spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 16,
  },
  aiChipsRow: {
    gap: 8,
  },
  aiActionChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.purpleMuted,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
  },
  aiActionText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 12,
  },
  aiPromptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.xs,
  },
  aiPromptInput: {
    flex: 1,
    height: 44,
    backgroundColor: THEME.colors.deepBlack,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    paddingHorizontal: 14,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: 13,
  },
  aiOutputScroll: {
    gap: THEME.spacing.sm,
    paddingBottom: THEME.spacing.lg,
  },
  aiHint: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: THEME.spacing.lg,
  },
});
