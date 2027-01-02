import React, { useCallback, useEffect, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';

import { KamuiCinematicBackground, LoadingState } from '@/components/animations';
import { GlassCard } from '@/components/cards';
import {
  CustomHeader,
  EmptyState,
  ErrorMessage,
  IconButton,
  ProgressBar,
  ScreenContainer,
  SectionTitle,
} from '@/components/common';
import { KamuiOfflineManagerPanel } from '@/components/library/KamuiOfflineManagerPanel';
import { LibraryBookDetailView } from '@/components/library/LibraryBookDetailView';
import { LibraryReaderView } from '@/components/library/LibraryReaderView';
import { MyLibraryView } from '@/components/library/MyLibraryView';
import { getSubjectsForLevel } from '@/constants/onboardingOptions';
import { THEME } from '@/constants/theme';
import {
  libraryService,
  type LibraryResource,
  type MyLibraryPayload,
} from '@/services/api/libraryService';
import { offlineLibraryStorage } from '@/services/storage/offlineLibraryStorage';
import { useAppStore } from '@/stores/useAppStore';

const KAMUI_PORTAL = require('@/assets/images/kamui-portal.jpg');

type LibraryView = 'home' | 'detail' | 'reader' | 'my-library';

const GRADES = [
  'All',
  'Grade 1',
  'Grade 2',
  'Grade 3',
  'Grade 4',
  'Grade 5',
  'Grade 6',
  'Grade 7',
  'Grade 8',
  'Grade 9',
  'Grade 10',
  'Grade 11',
  'Grade 12',
] as const;

const BOARDS = [
  'All',
  'CBSE',
  'ICSE',
  'Tamil Nadu State Board',
  'Other Indian State Boards',
  'International',
] as const;

const SORTS: { key: 'recent' | 'alphabetical' | 'popular'; label: string }[] = [
  { key: 'recent', label: 'Recent' },
  { key: 'alphabetical', label: 'A–Z' },
  { key: 'popular', label: 'Most Viewed' },
];

export default function KamuiLibraryScreen() {
  const router = useRouter();
  const student = useAppStore((s) => s.student);
  const onboarding = useAppStore((s) => s.onboarding);

  const [view, setView] = useState<LibraryView>('home');
  const [query, setQuery] = useState('');
  const [selectedGrade, setSelectedGrade] = useState<string>('All');
  const [selectedBoard, setSelectedBoard] = useState<string>('All');
  const [selectedSubject, setSelectedSubject] = useState<string>('All');
  const [availability, setAvailability] = useState<'all' | 'downloadable' | 'online'>('all');
  const [sort, setSort] = useState<'recent' | 'alphabetical' | 'popular'>('recent');

  const [resources, setResources] = useState<LibraryResource[]>([]);
  const [catalogueNote, setCatalogueNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [myLibrary, setMyLibrary] = useState<MyLibraryPayload>({
    savedBooks: [],
    recentlyRead: [],
    downloadedResources: [],
    bookmarks: [],
    annotations: [],
  });

  const [activeResource, setActiveResource] = useState<LibraryResource | null>(null);
  const [readerInitialPage, setReaderInitialPage] = useState(1);
  const [downloading, setDownloading] = useState(false);

  const subjectsForGrade = [
    'All',
    ...getSubjectsForLevel(selectedGrade === 'All' ? 'Grade 11' : selectedGrade),
  ];

  const fetchCatalogue = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await libraryService.searchResources({
        q: query.trim() || undefined,
        grade: selectedGrade,
        board: selectedBoard,
        subject: selectedSubject,
        availability,
        sort,
      });
      setResources(res.resources);
      setCatalogueNote(res.catalogueSummary.note);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load library catalogue.');
    } finally {
      setLoading(false);
    }
  }, [availability, query, selectedBoard, selectedGrade, selectedSubject, sort]);

  const fetchMyLibrary = useCallback(async () => {
    try {
      const lib = await libraryService.getMyLibrary();
      setMyLibrary(lib);
    } catch {
      // Ignore if backend unavailable
    }
  }, []);

  useEffect(() => {
    let active = true;
    libraryService
      .searchResources({
        q: query.trim() || undefined,
        grade: selectedGrade,
        board: selectedBoard,
        subject: selectedSubject,
        availability,
        sort,
      })
      .then((res) => {
        if (!active) return;
        setResources(res.resources);
        setCatalogueNote(res.catalogueSummary.note);
        setErrorMsg('');
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load library catalogue.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [availability, query, selectedBoard, selectedGrade, selectedSubject, sort]);

  useEffect(() => {
    libraryService
      .getMyLibrary()
      .then(setMyLibrary)
      .catch(() => {});
  }, []);

  const handleOpenDetail = async (resource: LibraryResource) => {
    setActiveResource(resource);
    setView('detail');
    try {
      const fresh = await libraryService.getResource(resource.id);
      setActiveResource(fresh.resource);
    } catch {
      // Keep existing resource object
    }
  };

  const handleOpenReader = async (resource: LibraryResource, page = 1) => {
    setActiveResource(resource);
    setReaderInitialPage(page);
    setView('reader');
    try {
      await libraryService.updateProgress(resource.id, page);
      void fetchMyLibrary();
    } catch {
      // Ignore progress sync error
    }
  };

  const handleToggleSave = async (resourceId: string) => {
    try {
      await libraryService.toggleSave(resourceId);
      await fetchMyLibrary();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save resource.');
    }
  };

  const handleDownload = async (resource: LibraryResource) => {
    if (!resource.downloadPermitted) {
      setErrorMsg('This resource cannot be downloaded due to publisher licensing.');
      return;
    }
    setDownloading(true);
    setErrorMsg('');
    try {
      await offlineLibraryStorage.saveResourceOffline(resource);
      await libraryService.setDownloaded(resource.id, true);
      await fetchMyLibrary();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Offline download failed.');
    } finally {
      setDownloading(false);
    }
  };

  const handleRemoveDownload = async (resourceId: string) => {
    await offlineLibraryStorage.removeOfflineResource(resourceId);
    await libraryService.setDownloaded(resourceId, false);
    await fetchMyLibrary();
  };

  const isResourceSaved = (id: string) =>
    myLibrary.savedBooks.some((item) => item.resource.id === id);

  const isResourceDownloaded = (id: string) =>
    myLibrary.downloadedResources.some((item) => item.resource.id === id);

  const continueReadingItem = myLibrary.recentlyRead[0];

  return (
    <ScreenContainer padded={false}>
      <KamuiCinematicBackground atmosphere="study" />

      {view !== 'reader' ? (
        <CustomHeader
          title={
            view === 'my-library'
              ? 'My Library'
              : view === 'detail'
                ? 'Resource Details'
                : 'KAMUI LIBRARY'
          }
          subtitle={
            view === 'home' ? 'Enter the Dimension of Knowledge.' : undefined
          }
          showBackButton
          onBackPress={() => {
            if (view === 'detail' || view === 'my-library') {
              setView('home');
            } else {
              router.back();
            }
          }}
          rightAction={
            <View style={styles.headerActions}>
              <IconButton
                icon="document-text-outline"
                variant="glass"
                rounded
                accessibilityLabel="Scrolls of Knowledge"
                onPress={() => router.push('/modules/scrolls')}
              />
              <IconButton
                icon="bookmarks-outline"
                variant="purple"
                rounded
                accessibilityLabel="Open My Library"
                onPress={() => setView('my-library')}
              />
            </View>
          }
        />
      ) : null}

      {view === 'home' ? (
        <ScrollView
          contentContainerStyle={styles.homeContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Portal Hero */}
          <View style={styles.portalHero}>
            <Image source={KAMUI_PORTAL} style={StyleSheet.absoluteFill} resizeMode="cover" />
            <LinearGradient
              colors={['rgba(8, 7, 13, 0.28)', 'rgba(8, 7, 13, 0.92)']}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.portalInner}>
              <Text style={styles.portalBadge}>WELCOME, {student.fullName.toUpperCase()}</Text>
              <Text style={styles.portalTitle}>Enter the Dimension of Knowledge</Text>
              <Text style={styles.portalSub}>
                {onboarding
                  ? `Tailored for ${onboarding.educationLevel} • ${onboarding.educationBoard}`
                  : 'Verified Open Educational Resources & Official Portals'}
              </Text>
            </View>
          </View>

          {/* Search Bar */}
          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={18} color={THEME.colors.silverMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search title, subject, chapter, author, keywords..."
              placeholderTextColor={THEME.colors.textMuted}
              style={styles.searchInput}
            />
            {query ? (
              <Pressable onPress={() => setQuery('')}>
                <Ionicons name="close-circle" size={18} color={THEME.colors.silverMuted} />
              </Pressable>
            ) : null}
          </View>

          <KamuiOfflineManagerPanel />

          {/* Continue Reading */}
          {continueReadingItem ? (
            <>
              <SectionTitle title="Continue Reading" accent="crimson" />
              <Pressable
                onPress={() =>
                  void handleOpenReader(
                    continueReadingItem.resource,
                    continueReadingItem.state.lastPage
                  )
                }
              >
                <GlassCard style={styles.continueCard}>
                  <Text style={styles.continueTitle}>{continueReadingItem.resource.title}</Text>
                  <ProgressBar
                    progress={continueReadingItem.state.progressPercent}
                    label={`Page ${continueReadingItem.state.lastPage} of ${continueReadingItem.state.totalPages}`}
                    accent="crimson"
                    height={6}
                  />
                </GlassCard>
              </Pressable>
            </>
          ) : null}

          {/* Grade 1-12 Filter */}
          <SectionTitle title="Grade-Wise Library" accent="purple" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
            {GRADES.map((g) => (
              <Pressable
                key={g}
                onPress={() => {
                  setSelectedGrade(g);
                  setSelectedSubject('All');
                }}
                style={[styles.filterChip, selectedGrade === g && styles.filterChipActive]}
              >
                <Text style={[styles.chipText, selectedGrade === g && styles.chipTextActive]}>
                  {g}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {/* Education Board Filter */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
            {BOARDS.map((b) => (
              <Pressable
                key={b}
                onPress={() => setSelectedBoard(b)}
                style={[styles.filterChip, selectedBoard === b && styles.filterChipPurple]}
              >
                <Text style={[styles.chipText, selectedBoard === b && styles.chipTextActive]}>
                  {b}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {/* Subject Filter */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
            {subjectsForGrade.map((sub) => (
              <Pressable
                key={sub}
                onPress={() => setSelectedSubject(sub)}
                style={[styles.filterChip, selectedSubject === sub && styles.filterChipActive]}
              >
                <Text style={[styles.chipText, selectedSubject === sub && styles.chipTextActive]}>
                  {sub}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {/* Sort & Availability */}
          <View style={styles.sortBar}>
            <View style={styles.sortGroup}>
              {SORTS.map((s) => (
                <Pressable
                  key={s.key}
                  onPress={() => setSort(s.key)}
                  style={[styles.miniPill, sort === s.key && styles.miniPillActive]}
                >
                  <Text style={styles.miniText}>{s.label}</Text>
                </Pressable>
              ))}
            </View>

            <Pressable
              onPress={() =>
                setAvailability((prev) =>
                  prev === 'all' ? 'downloadable' : prev === 'downloadable' ? 'online' : 'all'
                )
              }
              style={styles.miniPill}
            >
              <Text style={styles.miniText}>
                {availability === 'all'
                  ? 'All Access'
                  : availability === 'downloadable'
                    ? 'Offline Ready'
                    : 'Portal Only'}
              </Text>
            </Pressable>
          </View>

          {errorMsg ? <ErrorMessage title="Kamui Library" message={errorMsg} onRetry={() => void fetchCatalogue()} /> : null}

          <SectionTitle
            title={`Verified Catalogue (${resources.length})`}
            subtitle={catalogueNote}
            accent="crimson"
          />

          {loading ? (
            <GlassCard>
              <LoadingState size={42} label="Searching Kamui Archive..." />
            </GlassCard>
          ) : resources.length === 0 ? (
            <EmptyState
              title="No Resources Match Filters"
              description="This grade/board/subject combination does not have verified resources imported yet. Reset filters to view all verified OER resources."
              actionLabel="Reset Filters"
              onAction={() => {
                setQuery('');
                setSelectedGrade('All');
                setSelectedBoard('All');
                setSelectedSubject('All');
                setAvailability('all');
              }}
            />
          ) : (
            <View style={styles.catalogueList}>
              {resources.map((res) => (
                <Pressable
                  key={res.id}
                  onPress={() => void handleOpenDetail(res)}
                  style={({ pressed }) => [pressed && styles.pressed]}
                >
                  <GlassCard style={styles.bookCard}>
                    <View style={styles.bookRow}>
                      <LinearGradient
                        colors={[res.coverAccent, THEME.colors.charcoal]}
                        style={styles.thumbBox}
                      >
                        <Ionicons name="book-outline" size={24} color={THEME.colors.textPrimary} />
                      </LinearGradient>
                      <View style={styles.bookInfo}>
                        <Text style={styles.bookMeta}>
                          {res.grade} • {res.educationBoard} • {res.subject}
                        </Text>
                        <Text numberOfLines={2} style={styles.bookTitle}>
                          {res.title}
                        </Text>
                        <Text numberOfLines={1} style={styles.bookAuthor}>
                          {res.authorOrOrg} • {res.downloadPermitted ? 'Offline Permitted' : 'Read Online Only'}
                        </Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={THEME.colors.silverMuted} />
                    </View>
                  </GlassCard>
                </Pressable>
              ))}
            </View>
          )}
        </ScrollView>
      ) : null}

      {view === 'detail' && activeResource ? (
        <LibraryBookDetailView
          resource={activeResource}
          isSaved={isResourceSaved(activeResource.id)}
          isDownloaded={isResourceDownloaded(activeResource.id)}
          downloading={downloading}
          onReadOnline={() => void handleOpenReader(activeResource, 1)}
          onToggleSave={() => void handleToggleSave(activeResource.id)}
          onDownload={() => void handleDownload(activeResource)}
        />
      ) : null}

      {view === 'reader' && activeResource ? (
        <LibraryReaderView
          resource={activeResource}
          initialPage={readerInitialPage}
          language={onboarding?.preferredLanguage || 'English'}
          annotations={myLibrary.annotations}
          onPageChange={(page) => {
            void libraryService.updateProgress(activeResource.id, page).then(() => fetchMyLibrary());
          }}
          onBookmarkPage={(page, label) => {
            void libraryService.addBookmark(activeResource.id, page, label).then(() => fetchMyLibrary());
          }}
          onAddAnnotation={(page, highlightText, noteText) => {
            void libraryService
              .addAnnotation(activeResource.id, page, highlightText, noteText)
              .then(() => fetchMyLibrary());
          }}
          onExitReader={() => setView('detail')}
        />
      ) : null}

      {view === 'my-library' ? (
        <MyLibraryView
          library={myLibrary}
          onOpenResource={(resource, page) => void handleOpenReader(resource, page || 1)}
          onRemoveBookmark={(id) => {
            void libraryService.deleteBookmark(id).then(() => fetchMyLibrary());
          }}
          onRemoveAnnotation={(id) => {
            void libraryService.deleteAnnotation(id).then(() => fetchMyLibrary());
          }}
          onRemoveDownload={(id) => void handleRemoveDownload(id)}
        />
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerActions: {
    flexDirection: 'row',
    gap: THEME.spacing.xs,
  },
  homeContent: {
    padding: THEME.spacing.md,
    gap: THEME.spacing.md,
    paddingBottom: THEME.spacing.xxl,
  },
  portalHero: {
    height: 146,
    borderRadius: THEME.radius.xl,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  portalInner: {
    padding: THEME.spacing.md,
    gap: 3,
  },
  portalBadge: {
    color: THEME.colors.orangeGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
    letterSpacing: 1.4,
  },
  portalTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 18,
  },
  portalSub: {
    color: THEME.colors.silver,
    fontFamily: THEME.fonts.body,
    fontSize: 12,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
    backgroundColor: THEME.colors.charcoal,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    paddingHorizontal: THEME.spacing.md,
    height: 46,
  },
  searchInput: {
    flex: 1,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: 13.5,
  },
  continueCard: {
    gap: 8,
    borderColor: THEME.colors.crimsonBorder,
  },
  continueTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 14,
  },
  chipsRow: {
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
  },
  filterChipActive: {
    backgroundColor: THEME.colors.crimson,
    borderColor: THEME.colors.crimsonGlow,
  },
  filterChipPurple: {
    backgroundColor: THEME.colors.purple,
    borderColor: THEME.colors.purpleGlow,
  },
  chipText: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.nav,
    fontSize: 12,
  },
  chipTextActive: {
    color: THEME.colors.textPrimary,
  },
  sortBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: THEME.spacing.sm,
  },
  sortGroup: {
    flexDirection: 'row',
    gap: 6,
  },
  miniPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  miniPillActive: {
    borderColor: THEME.colors.crimsonGlow,
    backgroundColor: THEME.colors.crimsonMuted,
  },
  miniText: {
    color: THEME.colors.silver,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
  },
  catalogueList: {
    gap: THEME.spacing.sm,
  },
  pressed: {
    opacity: 0.84,
  },
  bookCard: {
    paddingVertical: 4,
  },
  bookRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.md,
  },
  thumbBox: {
    width: 54,
    height: 70,
    borderRadius: THEME.radius.sm,
    borderWidth: 1,
    borderColor: THEME.colors.holographicBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookInfo: {
    flex: 1,
    gap: 3,
  },
  bookMeta: {
    color: THEME.colors.purpleGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 10.5,
  },
  bookTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 14,
  },
  bookAuthor: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 11.5,
  },
});
