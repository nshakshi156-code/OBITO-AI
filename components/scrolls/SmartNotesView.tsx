import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { GlassCard } from '@/components/cards';
import {
  EmptyState,
  ErrorMessage,
  PrimaryButton,
  RichAiMessageText,
  SecondaryButton,
} from '@/components/common';
import { THEME } from '@/constants/theme';
import { ScrollAttachment, ScrollNote, scrollsService } from '@/services/api/scrollsService';

export interface SmartNotesViewProps {
  notes: ScrollNote[];
  selectedNoteId: string | null;
  defaultGrade: string;
  defaultBoard: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectNote: (note: ScrollNote | null) => void;
  onNoteSaved: (note: ScrollNote) => void;
  onNoteDeleted: (id: string) => void;
  onConvertToFlashcards: (noteId: string) => void;
}

type AutosaveState = 'idle' | 'saving' | 'saved' | 'error';

const FORMAT_BUTTONS: { label: string; token: string; wrap?: [string, string] }[] = [
  { label: 'H1', token: '\n# ' },
  { label: 'H2', token: '\n## ' },
  { label: 'Bold', token: '**bold**', wrap: ['**', '**'] },
  { label: 'Italic', token: '*italic*', wrap: ['*', '*'] },
  { label: 'Underline', token: '__underlined__', wrap: ['__', '__'] },
  { label: '• List', token: '\n- ' },
  { label: '1. List', token: '\n1. ' },
  { label: 'Highlight', token: '==highlight==', wrap: ['==', '=='] },
];

export function SmartNotesView({
  notes,
  selectedNoteId,
  defaultGrade,
  defaultBoard,
  searchQuery,
  onSearchChange,
  onSelectNote,
  onNoteSaved,
  onNoteDeleted,
  onConvertToFlashcards,
}: SmartNotesViewProps) {
  const activeNote = notes.find((n) => n.id === selectedNoteId) ?? null;

  const [editingId, setEditingId] = useState<string | null>(activeNote?.id ?? null);
  const [title, setTitle] = useState(activeNote?.title ?? '');
  const [content, setContent] = useState(activeNote?.content ?? '');
  const [grade, setGrade] = useState(activeNote?.grade ?? defaultGrade);
  const [board, setBoard] = useState(activeNote?.board ?? defaultBoard);
  const [subject, setSubject] = useState(activeNote?.subject ?? 'General');
  const [chapter, setChapter] = useState(activeNote?.chapter ?? 'General');
  const [attachments, setAttachments] = useState<ScrollAttachment[]>(activeNote?.attachments ?? []);
  const [isFavourite, setIsFavourite] = useState(activeNote?.isFavourite ?? false);
  const [isBookmarked, setIsBookmarked] = useState(activeNote?.isBookmarked ?? false);
  const [previewMode, setPreviewMode] = useState(false);

  const [autosaveState, setAutosaveState] = useState<AutosaveState>('idle');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [selection, setSelection] = useState<{ start: number; end: number }>({ start: 0, end: 0 });

  const skipAutosaveRef = useRef(true);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadIntoEditor = (note: ScrollNote | null) => {
    skipAutosaveRef.current = true;
    if (note) {
      setEditingId(note.id);
      setTitle(note.title);
      setContent(note.content);
      setGrade(note.grade);
      setBoard(note.board);
      setSubject(note.subject);
      setChapter(note.chapter);
      setAttachments(note.attachments);
      setIsFavourite(note.isFavourite);
      setIsBookmarked(note.isBookmarked);
    } else {
      setEditingId(null);
      setTitle('');
      setContent('');
      setGrade(defaultGrade);
      setBoard(defaultBoard);
      setSubject('General');
      setChapter('General');
      setAttachments([]);
      setIsFavourite(false);
      setIsBookmarked(false);
    }
    setAutosaveState('idle');
    setErrorText(null);
    setTimeout(() => {
      skipAutosaveRef.current = false;
    }, 50);
  };

  useEffect(() => {
    if (activeNote && activeNote.id !== editingId) {
      const id = setTimeout(() => {
        loadIntoEditor(activeNote);
      }, 0);
      return () => clearTimeout(id);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeNote?.id]);

  const performSave = async (isManual = false) => {
    if (!title.trim() || !content.trim()) {
      if (isManual) {
        setErrorText('Please enter both a note title and content before saving.');
      }
      return;
    }

    setAutosaveState('saving');
    setErrorText(null);
    try {
      const payload = {
        title: title.trim(),
        content,
        grade: grade.trim() || defaultGrade,
        board: board.trim() || defaultBoard,
        subject: subject.trim() || 'General',
        chapter: chapter.trim() || 'General',
        attachments,
        isFavourite,
        isBookmarked,
      };
      const res = editingId
        ? await scrollsService.updateNote(editingId, payload)
        : await scrollsService.createNote(payload);

      setEditingId(res.note.id);
      onSelectNote(res.note);
      onNoteSaved(res.note);
      setAutosaveState('saved');
    } catch (err) {
      setAutosaveState('error');
      setErrorText(err instanceof Error ? err.message : 'Failed to save note.');
    }
  };

  useEffect(() => {
    if (skipAutosaveRef.current) return;
    if (!editingId || !title.trim() || !content.trim()) return;

    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      void performSave(false);
    }, 1500);

    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, content, grade, board, subject, chapter, attachments, isFavourite, isBookmarked]);

  const applyFormat = (btn: (typeof FORMAT_BUTTONS)[number]) => {
    if (btn.wrap && selection.end > selection.start) {
      const selected = content.slice(selection.start, selection.end);
      const next =
        content.slice(0, selection.start) +
        btn.wrap[0] +
        selected +
        btn.wrap[1] +
        content.slice(selection.end);
      setContent(next);
    } else {
      const insertAt = selection.start || content.length;
      const next = content.slice(0, insertAt) + btn.token + content.slice(insertAt);
      setContent(next);
    }
  };

  const handleAttachImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
    if (!res.canceled && res.assets[0]) {
      const name = res.assets[0].fileName ?? `image-${attachments.length + 1}.jpg`;
      setAttachments((prev) => [...prev, { name, type: 'image' }]);
    }
  };

  const handleAttachDoc = async () => {
    const res = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    if (!res.canceled && res.assets[0]) {
      setAttachments((prev) => [...prev, { name: res.assets[0].name, type: 'document' }]);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await scrollsService.deleteNote(id);
      onNoteDeleted(id);
      if (editingId === id) {
        loadIntoEditor(null);
        onSelectNote(null);
      }
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to delete note.');
    }
  };

  return (
    <View style={styles.container}>
      {/* Search + New Note Bar */}
      <View style={styles.searchRow}>
        <View style={styles.searchInputWrap}>
          <Ionicons name="search-outline" size={16} color={THEME.colors.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={onSearchChange}
            placeholder="Search notes, subjects, chapters..."
            placeholderTextColor={THEME.colors.textMuted}
            style={styles.searchInput}
          />
          {searchQuery ? (
            <Pressable onPress={() => onSearchChange('')}>
              <Ionicons name="close-circle" size={16} color={THEME.colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
        <Pressable
          onPress={() => {
            onSelectNote(null);
            loadIntoEditor(null);
          }}
          style={styles.newNoteBtn}
        >
          <Ionicons name="add" size={18} color={THEME.colors.textPrimary} />
          <Text style={styles.newNoteText}>New</Text>
        </Pressable>
      </View>

      {/* Saved Notes Horizontal Strip */}
      {notes.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.notesStrip}>
          {notes.map((note) => {
            const active = note.id === editingId;
            return (
              <Pressable
                key={note.id}
                onPress={() => {
                  onSelectNote(note);
                  loadIntoEditor(note);
                }}
                style={[styles.notePill, active && styles.notePillActive]}
              >
                <View style={styles.notePillTop}>
                  <Text numberOfLines={1} style={styles.notePillTitle}>
                    {note.title}
                  </Text>
                  {note.isFavourite ? (
                    <Ionicons name="star" size={12} color={THEME.colors.gold} />
                  ) : null}
                </View>
                <Text numberOfLines={1} style={styles.notePillMeta}>
                  {note.subject} • {note.grade}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : (
        <EmptyState
          title="No Scrolls Written Yet"
          description="Create your first smart note below or generate a summary to build your knowledge archive."
        />
      )}

      {/* Rich Note Editor */}
      <GlassCard style={styles.editorCard}>
        <View style={styles.editorHeader}>
          <Text style={styles.editorBadge}>
            {editingId ? 'EDITING SCROLL' : 'NEW SMART SCROLL'}
          </Text>
          <View style={styles.editorActionsTop}>
            {autosaveState === 'saving' ? (
              <Text style={styles.statusSaving}>Autosaving...</Text>
            ) : autosaveState === 'saved' ? (
              <Text style={styles.statusSaved}>Saved</Text>
            ) : autosaveState === 'error' ? (
              <Pressable onPress={() => void performSave(true)}>
                <Text style={styles.statusError}>Save failed • Tap to retry</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={() => setIsFavourite((v) => !v)} hitSlop={8}>
              <Ionicons
                name={isFavourite ? 'star' : 'star-outline'}
                size={20}
                color={isFavourite ? THEME.colors.gold : THEME.colors.textMuted}
              />
            </Pressable>
            <Pressable onPress={() => setIsBookmarked((v) => !v)} hitSlop={8}>
              <Ionicons
                name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                size={20}
                color={isBookmarked ? THEME.colors.crimsonGlow : THEME.colors.textMuted}
              />
            </Pressable>
            <Pressable onPress={() => setPreviewMode((v) => !v)} style={styles.previewToggle}>
              <Text style={styles.previewToggleText}>{previewMode ? 'Edit' : 'Preview'}</Text>
            </Pressable>
          </View>
        </View>

        {errorText ? <ErrorMessage message={errorText} /> : null}

        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Scroll Title (e.g., Newton's Laws of Motion)"
          placeholderTextColor={THEME.colors.textMuted}
          style={styles.titleInput}
        />

        <View style={styles.metaRow}>
          <TextInput
            value={grade}
            onChangeText={setGrade}
            placeholder="Grade"
            placeholderTextColor={THEME.colors.textMuted}
            style={[styles.metaInput, { flex: 1 }]}
          />
          <TextInput
            value={subject}
            onChangeText={setSubject}
            placeholder="Subject"
            placeholderTextColor={THEME.colors.textMuted}
            style={[styles.metaInput, { flex: 1.3 }]}
          />
          <TextInput
            value={chapter}
            onChangeText={setChapter}
            placeholder="Chapter"
            placeholderTextColor={THEME.colors.textMuted}
            style={[styles.metaInput, { flex: 1.4 }]}
          />
        </View>

        {/* Formatting Toolbar */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.toolbar}>
          {FORMAT_BUTTONS.map((btn) => (
            <Pressable key={btn.label} onPress={() => applyFormat(btn)} style={styles.toolBtn}>
              <Text style={styles.toolBtnText}>{btn.label}</Text>
            </Pressable>
          ))}
          <Pressable onPress={() => void handleAttachImage()} style={styles.toolBtn}>
            <Ionicons name="image-outline" size={14} color={THEME.colors.textSecondary} />
          </Pressable>
          <Pressable onPress={() => void handleAttachDoc()} style={styles.toolBtn}>
            <Ionicons name="attach-outline" size={14} color={THEME.colors.textSecondary} />
          </Pressable>
        </ScrollView>

        {previewMode ? (
          <View style={styles.previewBox}>
            <RichAiMessageText content={content || '*Nothing written yet.*'} />
          </View>
        ) : (
          <TextInput
            value={content}
            onChangeText={setContent}
            onSelectionChange={(e) => setSelection(e.nativeEvent.selection)}
            placeholder="Write structured notes, formulas, key points, or paste study material..."
            placeholderTextColor={THEME.colors.textMuted}
            multiline
            textAlignVertical="top"
            style={styles.contentInput}
          />
        )}

        {attachments.length > 0 ? (
          <View style={styles.attachmentsRow}>
            {attachments.map((att, idx) => (
              <View key={`${att.name}-${idx}`} style={styles.attChip}>
                <Ionicons
                  name={att.type === 'image' ? 'image-outline' : 'document-text-outline'}
                  size={13}
                  color={THEME.colors.purpleGlow}
                />
                <Text numberOfLines={1} style={styles.attText}>
                  {att.name}
                </Text>
                <Pressable
                  onPress={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                >
                  <Ionicons name="close" size={13} color={THEME.colors.textMuted} />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.saveRow}>
          <PrimaryButton
            title={editingId ? 'Save Changes' : 'Save Scroll'}
            onPress={() => void performSave(true)}
            style={{ flex: 1 }}
          />
          {editingId ? (
            <Pressable onPress={() => void handleDelete(editingId)} style={styles.deleteBtn}>
              <Ionicons name="trash-outline" size={18} color={THEME.colors.error} />
            </Pressable>
          ) : null}
        </View>

        {/* Cross-Module AI Integration */}
        <View style={styles.aiIntegrationRow}>
          <SecondaryButton
            title="Ask Sharingan AI"
            onPress={() =>
              router.push({
                pathname: '/modules/sharingan-ai',
                params: {
                  prompt: `Explain and expand on my note "${title || 'Study Note'}":\n${content.slice(0, 600)}`,
                },
              })
            }
            style={{ flex: 1 }}
          />
          <SecondaryButton
            title="Obito Socrates"
            onPress={() =>
              router.push({
                pathname: '/modules/obito-socrates',
                params: { topic: title || subject || 'Study Topic' },
              })
            }
            style={{ flex: 1 }}
          />
        </View>

        {editingId ? (
          <Pressable
            onPress={() => onConvertToFlashcards(editingId)}
            style={styles.flashcardConvertBtn}
          >
            <Ionicons name="albums-outline" size={16} color={THEME.colors.purpleGlow} />
            <Text style={styles.flashcardConvertText}>Convert This Scroll into Flashcards</Text>
          </Pressable>
        ) : null}

        <Pressable
          onPress={() =>
            router.push({
              pathname: '/modules/shinobi-missions',
              params: {
                title: title ? `Revise ${title}` : 'Study Scroll Mission',
                subject: subject || 'General',
                chapter: chapter || '',
                sourceModule: 'scrolls',
              },
            })
          }
          style={styles.flashcardConvertBtn}
        >
          <Ionicons name="calendar-outline" size={16} color={THEME.colors.crimsonGlow} />
          <Text style={styles.flashcardConvertText}>Schedule as Shinobi Mission</Text>
        </Pressable>
      </GlassCard>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  searchRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  searchInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: {
    flex: 1,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: THEME.fontSizes.sm,
  },
  newNoteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.colors.crimson,
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 12,
  },
  newNoteText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: THEME.fontSizes.sm,
  },
  notesStrip: { maxHeight: 74 },
  notePill: {
    width: 170,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 12,
    padding: 10,
    marginRight: 8,
  },
  notePillActive: {
    borderColor: THEME.colors.crimsonGlow,
    backgroundColor: THEME.colors.crimsonMuted,
  },
  notePillTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 4 },
  notePillTitle: {
    flex: 1,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.bodySemiBold,
    fontSize: THEME.fontSizes.sm,
  },
  notePillMeta: {
    color: THEME.colors.textMuted,
    fontFamily: THEME.fonts.body,
    fontSize: THEME.fontSizes.xs,
    marginTop: 4,
  },
  editorCard: { padding: 14, gap: 10 },
  editorHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  editorBadge: {
    color: THEME.colors.crimsonGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: THEME.fontSizes.xs,
    letterSpacing: 1,
  },
  editorActionsTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statusSaving: { color: THEME.colors.gold, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  statusSaved: { color: THEME.colors.success, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  statusError: { color: THEME.colors.error, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  previewToggle: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: THEME.colors.purpleMuted,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
  },
  previewToggleText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: THEME.fontSizes.xs,
  },
  titleInput: {
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.bodySemiBold,
    fontSize: THEME.fontSizes.md,
  },
  metaRow: { flexDirection: 'row', gap: 8 },
  metaInput: {
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: THEME.colors.textSecondary,
    fontFamily: THEME.fonts.body,
    fontSize: THEME.fontSizes.xs,
  },
  toolbar: { maxHeight: 38 },
  toolBtn: {
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginRight: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  toolBtnText: {
    color: THEME.colors.textSecondary,
    fontFamily: THEME.fonts.nav,
    fontSize: THEME.fontSizes.xs,
  },
  contentInput: {
    minHeight: 160,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 10,
    padding: 12,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: THEME.fontSizes.sm,
    lineHeight: 20,
  },
  previewBox: {
    minHeight: 160,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    borderRadius: 10,
    padding: 12,
  },
  attachmentsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  attChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.colors.purpleMuted,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    maxWidth: 190,
  },
  attText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs, flexShrink: 1 },
  saveRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  deleteBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: THEME.colors.errorMuted,
    borderWidth: 1,
    borderColor: THEME.colors.error,
    justifyContent: 'center',
    alignItems: 'center',
  },
  aiIntegrationRow: { flexDirection: 'row', gap: 8 },
  flashcardConvertBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.purpleMuted,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
  },
  flashcardConvertText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: THEME.fontSizes.sm,
  },
});
