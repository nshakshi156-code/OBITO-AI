import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { KamuiCinematicBackground, LoadingAnimation } from '@/components/animations';
import { GlassCard, GlowingCard } from '@/components/cards';
import { CustomHeader, EmptyState, ErrorMessage, ScreenContainer, SectionTitle } from '@/components/common';
import { FlashcardsView } from '@/components/scrolls/FlashcardsView';
import { MindMapView } from '@/components/scrolls/MindMapView';
import { QuickRevisionView } from '@/components/scrolls/QuickRevisionView';
import { ScrollsSummaryView } from '@/components/scrolls/ScrollsSummaryView';
import { SmartNotesView } from '@/components/scrolls/SmartNotesView';
import { THEME } from '@/constants/theme';
import {
  ScrollFlashcard,
  ScrollMindMap,
  ScrollNote,
  ScrollSummary,
  ScrollsWorkspace,
  scrollsService,
} from '@/services/api/scrollsService';
import { useAppStore } from '@/stores/useAppStore';

type ScrollsSection =
  | 'overview'
  | 'notes'
  | 'summaries'
  | 'flashcards'
  | 'mindmaps'
  | 'revision'
  | 'bookmarks'
  | 'recent';

const WORKSPACE_TILES: {
  id: ScrollsSection;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  accent: string;
}[] = [
  { id: 'notes', label: 'My Notes', icon: 'document-text-outline', accent: THEME.colors.crimsonGlow },
  { id: 'summaries', label: 'AI Summaries', icon: 'sparkles-outline', accent: THEME.colors.purpleGlow },
  { id: 'flashcards', label: 'Flashcards', icon: 'albums-outline', accent: THEME.colors.gold },
  { id: 'mindmaps', label: 'Mind Maps', icon: 'git-network-outline', accent: THEME.colors.cyan },
  { id: 'revision', label: 'Quick Revision', icon: 'flash-outline', accent: THEME.colors.orangeGlow },
  { id: 'bookmarks', label: 'Bookmarks', icon: 'bookmark-outline', accent: THEME.colors.crimsonGlow },
  { id: 'recent', label: 'Recently Viewed', icon: 'time-outline', accent: THEME.colors.purpleGlow },
];

export default function ScrollsOfKnowledgeScreen() {
  const onboarding = useAppStore((s) => s.onboarding);
  const defaultGrade = onboarding?.educationLevel || 'Grade 10';
  const defaultBoard = onboarding?.educationBoard || 'CBSE';
  const defaultLanguage = onboarding?.preferredLanguage || 'English';

  const [section, setSection] = useState<ScrollsSection>('overview');
  const [workspace, setWorkspace] = useState<ScrollsWorkspace | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  const loadWorkspace = useCallback((query?: string) => {
    setErrorText(null);
    return scrollsService
      .getWorkspace(query)
      .then((data) => {
        setWorkspace(data);
        setLoading(false);
      })
      .catch((err) => {
        setErrorText(err instanceof Error ? err.message : 'Unable to load Scrolls workspace.');
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    let active = true;
    scrollsService
      .getWorkspace(searchQuery)
      .then((data) => {
        if (!active) return;
        setWorkspace(data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorText(err instanceof Error ? err.message : 'Unable to load Scrolls workspace.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [searchQuery]);

  const handleNoteSaved = (saved: ScrollNote) => {
    setWorkspace((prev) => {
      if (!prev) return prev;
      const exists = prev.notes.some((n) => n.id === saved.id);
      const nextNotes = exists
        ? prev.notes.map((n) => (n.id === saved.id ? saved : n))
        : [saved, ...prev.notes];
      return {
        ...prev,
        notes: nextNotes,
        bookmarks: nextNotes.filter((n) => n.isBookmarked || n.isFavourite),
        recentlyViewed: nextNotes.slice(0, 6),
      };
    });
  };

  const handleNoteDeleted = (id: string) => {
    setWorkspace((prev) => {
      if (!prev) return prev;
      const nextNotes = prev.notes.filter((n) => n.id !== id);
      return {
        ...prev,
        notes: nextNotes,
        bookmarks: prev.bookmarks.filter((n) => n.id !== id),
        recentlyViewed: prev.recentlyViewed.filter((n) => n.id !== id),
      };
    });
  };

  const handleSummaryCreated = (summary: ScrollSummary) => {
    setWorkspace((prev) => (prev ? { ...prev, summaries: [summary, ...prev.summaries] } : prev));
  };

  const handleCardsGenerated = (cards: ScrollFlashcard[]) => {
    setWorkspace((prev) => (prev ? { ...prev, flashcards: [...cards, ...prev.flashcards] } : prev));
  };

  const handleCardUpdated = (card: ScrollFlashcard) => {
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            flashcards: prev.flashcards.map((c) => (c.id === card.id ? card : c)),
          }
        : prev
    );
  };

  const handleMindMapSaved = (map: ScrollMindMap) => {
    setWorkspace((prev) => {
      if (!prev) return prev;
      const exists = prev.mindmaps.some((m) => m.id === map.id);
      return {
        ...prev,
        mindmaps: exists
          ? prev.mindmaps.map((m) => (m.id === map.id ? map : m))
          : [map, ...prev.mindmaps],
      };
    });
  };

  const handleMindMapDeleted = (id: string) => {
    setWorkspace((prev) =>
      prev ? { ...prev, mindmaps: prev.mindmaps.filter((m) => m.id !== id) } : prev
    );
  };

  const handleConvertNoteToFlashcards = async (noteId: string) => {
    setActionBanner('Generating flashcards from your scroll...');
    try {
      const res = await scrollsService.generateFlashcards({
        noteId,
        language: defaultLanguage,
      });
      handleCardsGenerated(res.flashcards);
      setActionBanner(null);
      setSection('flashcards');
    } catch (err) {
      setActionBanner(null);
      setErrorText(err instanceof Error ? err.message : 'Unable to convert note to flashcards.');
    }
  };

  const notes = workspace?.notes ?? [];
  const summaries = workspace?.summaries ?? [];
  const flashcards = workspace?.flashcards ?? [];
  const mindmaps = workspace?.mindmaps ?? [];
  const bookmarks = workspace?.bookmarks ?? [];
  const recentlyViewed = workspace?.recentlyViewed ?? [];
  const curriculumSources = workspace?.curriculumSources ?? [];

  return (
    <ScreenContainer scrollable={false} padded={false}>
      <KamuiCinematicBackground atmosphere="study" />
      <CustomHeader
        title="SCROLLS OF KNOWLEDGE"
        subtitle="Smart Notes, Summaries, Flashcards & Mind Maps"
        showBackButton
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Hero Banner */}
        <GlowingCard style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroEyebrow}>SHINOBI KNOWLEDGE ARCHIVE</Text>
              <Text style={styles.heroTitle}>Organize, Summarize & Master Every Scroll</Text>
              <Text style={styles.heroSubtitle}>
                {defaultGrade} • {defaultBoard} • {notes.length} Notes • {summaries.length} Summaries •{' '}
                {flashcards.length} Cards
              </Text>
            </View>
            <Pressable
              onPress={() => {
                setSelectedNoteId(null);
                setSection('notes');
              }}
              style={styles.createNewBtn}
            >
              <Ionicons name="add-circle" size={18} color={THEME.colors.textPrimary} />
              <Text style={styles.createNewText}>Create New</Text>
            </Pressable>
          </View>
        </GlowingCard>

        {/* Horizontal Workspace Navigation */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.navStrip}>
          <Pressable
            onPress={() => setSection('overview')}
            style={[styles.navChip, section === 'overview' && styles.navChipActive]}
          >
            <Ionicons name="grid-outline" size={14} color={THEME.colors.textPrimary} />
            <Text style={styles.navChipText}>Dashboard</Text>
          </Pressable>
          {WORKSPACE_TILES.map((tile) => (
            <Pressable
              key={tile.id}
              onPress={() => setSection(tile.id)}
              style={[styles.navChip, section === tile.id && styles.navChipActive]}
            >
              <Ionicons name={tile.icon} size={14} color={tile.accent} />
              <Text style={styles.navChipText}>{tile.label}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {actionBanner ? <LoadingAnimation label={actionBanner} /> : null}
        {errorText ? (
          <ErrorMessage message={errorText} onRetry={() => void loadWorkspace(searchQuery)} />
        ) : null}

        {loading && !workspace ? (
          <LoadingAnimation label="Unsealing Scrolls of Knowledge..." />
        ) : null}

        {/* Knowledge Dashboard Overview */}
        {section === 'overview' ? (
          <View style={styles.overviewWrap}>
            <SectionTitle
              title="Knowledge Workspace"
              subtitle="Choose a study tool or jump into your recent scrolls"
            />
            <View style={styles.tileGrid}>
              {WORKSPACE_TILES.map((tile) => {
                const count =
                  tile.id === 'notes'
                    ? notes.length
                    : tile.id === 'summaries'
                      ? summaries.length
                      : tile.id === 'flashcards'
                        ? flashcards.length
                        : tile.id === 'mindmaps'
                          ? mindmaps.length
                          : tile.id === 'bookmarks'
                            ? bookmarks.length
                            : tile.id === 'recent'
                              ? recentlyViewed.length
                              : flashcards.filter((c) => c.status === 'needs_revision').length;
                return (
                  <Pressable
                    key={tile.id}
                    onPress={() => setSection(tile.id)}
                    style={styles.tilePress}
                  >
                    <GlassCard style={styles.tileCard}>
                      <View style={[styles.tileIconWrap, { borderColor: tile.accent }]}>
                        <Ionicons name={tile.icon} size={20} color={tile.accent} />
                      </View>
                      <Text style={styles.tileTitle}>{tile.label}</Text>
                      <Text style={styles.tileCount}>{count} items</Text>
                    </GlassCard>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {section === 'notes' ? (
          <SmartNotesView
            notes={notes}
            selectedNoteId={selectedNoteId}
            defaultGrade={defaultGrade}
            defaultBoard={defaultBoard}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSelectNote={(note) => setSelectedNoteId(note?.id ?? null)}
            onNoteSaved={handleNoteSaved}
            onNoteDeleted={handleNoteDeleted}
            onConvertToFlashcards={(id) => void handleConvertNoteToFlashcards(id)}
          />
        ) : null}

        {section === 'summaries' ? (
          <ScrollsSummaryView
            summaries={summaries}
            notes={notes}
            curriculumSources={curriculumSources}
            defaultLanguage={defaultLanguage}
            onSummaryCreated={handleSummaryCreated}
          />
        ) : null}

        {section === 'flashcards' ? (
          <FlashcardsView
            flashcards={flashcards}
            notes={notes}
            curriculumSources={curriculumSources}
            defaultLanguage={defaultLanguage}
            onCardsGenerated={handleCardsGenerated}
            onCardUpdated={handleCardUpdated}
          />
        ) : null}

        {section === 'mindmaps' ? (
          <MindMapView
            mindmaps={mindmaps}
            defaultGrade={defaultGrade}
            onMindMapSaved={handleMindMapSaved}
            onMindMapDeleted={handleMindMapDeleted}
          />
        ) : null}

        {section === 'revision' ? (
          <QuickRevisionView
            summaries={summaries}
            flashcards={flashcards}
            notes={notes}
            onOpenFlashcards={() => setSection('flashcards')}
            onOpenSummaries={() => setSection('summaries')}
          />
        ) : null}

        {section === 'bookmarks' ? (
          bookmarks.length === 0 ? (
            <EmptyState
              title="No Bookmarked Scrolls"
              description="Star or bookmark any Smart Note to pin it here for instant access."
            />
          ) : (
            <View style={{ gap: 10 }}>
              {bookmarks.map((note) => (
                <Pressable
                  key={note.id}
                  onPress={() => {
                    setSelectedNoteId(note.id);
                    setSection('notes');
                  }}
                >
                  <GlassCard style={styles.listCard}>
                    <View style={styles.listHeader}>
                      <Text style={styles.listTitle}>{note.title}</Text>
                      <Ionicons name="bookmark" size={16} color={THEME.colors.crimsonGlow} />
                    </View>
                    <Text style={styles.listMeta}>
                      {note.subject} • {note.chapter} • {note.grade}
                    </Text>
                  </GlassCard>
                </Pressable>
              ))}
            </View>
          )
        ) : null}

        {section === 'recent' ? (
          recentlyViewed.length === 0 ? (
            <EmptyState
              title="No Recently Viewed Scrolls"
              description="Notes you create or open will appear here in chronological order."
            />
          ) : (
            <View style={{ gap: 10 }}>
              {recentlyViewed.map((note) => (
                <Pressable
                  key={note.id}
                  onPress={() => {
                    setSelectedNoteId(note.id);
                    setSection('notes');
                  }}
                >
                  <GlassCard style={styles.listCard}>
                    <View style={styles.listHeader}>
                      <Text style={styles.listTitle}>{note.title}</Text>
                      <Ionicons name="time-outline" size={16} color={THEME.colors.purpleGlow} />
                    </View>
                    <Text style={styles.listMeta}>
                      {note.subject} • {note.chapter} • Updated{' '}
                      {new Date(note.updatedAt).toLocaleDateString()}
                    </Text>
                  </GlassCard>
                </Pressable>
              ))}
            </View>
          )
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: { padding: 16, gap: 14, paddingBottom: 40 },
  heroCard: { padding: 16 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroEyebrow: {
    color: THEME.colors.crimsonGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
    letterSpacing: 1.1,
  },
  heroTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: THEME.fontSizes.lg,
    marginTop: 4,
  },
  heroSubtitle: {
    color: THEME.colors.textMuted,
    fontFamily: THEME.fonts.body,
    fontSize: THEME.fontSizes.xs,
    marginTop: 6,
  },
  createNewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.colors.crimson,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  createNewText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  navStrip: { maxHeight: 42 },
  navChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 8,
  },
  navChipActive: {
    backgroundColor: THEME.colors.crimsonMuted,
    borderColor: THEME.colors.crimsonGlow,
  },
  navChipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  overviewWrap: { gap: 12 },
  tileGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tilePress: { width: '48%' },
  tileCard: { padding: 14, gap: 8 },
  tileIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tileTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: THEME.fontSizes.sm,
  },
  tileCount: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  listCard: { padding: 14, gap: 6 },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  listTitle: {
    flex: 1,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.bodySemiBold,
    fontSize: THEME.fontSizes.md,
  },
  listMeta: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
});
