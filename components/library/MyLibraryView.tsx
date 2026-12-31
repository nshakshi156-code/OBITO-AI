import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { GlassCard } from '@/components/cards';
import { EmptyState, IconButton, ProgressBar } from '@/components/common';
import { THEME } from '@/constants/theme';
import type { LibraryResource, MyLibraryPayload } from '@/services/api/libraryService';

export interface MyLibraryViewProps {
  library: MyLibraryPayload;
  onOpenResource: (resource: LibraryResource, page?: number) => void;
  onRemoveBookmark: (id: string) => void;
  onRemoveAnnotation: (id: string) => void;
  onRemoveDownload: (resourceId: string) => void;
}

type TabKey = 'saved' | 'recent' | 'bookmarks' | 'downloads' | 'notes';

export function MyLibraryView({
  library,
  onOpenResource,
  onRemoveBookmark,
  onRemoveAnnotation,
  onRemoveDownload,
}: MyLibraryViewProps) {
  const [tab, setTab] = useState<TabKey>('saved');

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsRow}>
        {(
          [
            { key: 'saved', label: `Saved (${library.savedBooks.length})` },
            { key: 'recent', label: `History (${library.recentlyRead.length})` },
            { key: 'bookmarks', label: `Bookmarks (${library.bookmarks.length})` },
            { key: 'downloads', label: `Offline (${library.downloadedResources.length})` },
            { key: 'notes', label: `Notes (${library.annotations.length})` },
          ] as const
        ).map((t) => (
          <Pressable
            key={t.key}
            onPress={() => setTab(t.key)}
            style={[styles.tabPill, tab === t.key && styles.tabPillActive]}
          >
            <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>{t.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {tab === 'saved' ? (
        library.savedBooks.length === 0 ? (
          <EmptyState
            title="No Saved Books"
            description="Tap Add to My Library on any resource to keep it here."
          />
        ) : (
          library.savedBooks.map(({ resource, state }) => (
            <Pressable key={resource.id} onPress={() => onOpenResource(resource, state.lastPage)}>
              <GlassCard style={styles.itemCard}>
                <Text style={styles.itemTitle}>{resource.title}</Text>
                <Text style={styles.itemMeta}>
                  {resource.grade} • {resource.subject}
                </Text>
                <ProgressBar progress={state.progressPercent} label="Reading Progress" height={6} />
              </GlassCard>
            </Pressable>
          ))
        )
      ) : null}

      {tab === 'recent' ? (
        library.recentlyRead.length === 0 ? (
          <EmptyState
            title="No Reading History"
            description="Resources you open in the Smart Reader will appear here."
          />
        ) : (
          library.recentlyRead.map(({ resource, state }) => (
            <Pressable key={resource.id} onPress={() => onOpenResource(resource, state.lastPage)}>
              <GlassCard style={styles.itemCard}>
                <Text style={styles.itemTitle}>{resource.title}</Text>
                <Text style={styles.itemMeta}>
                  Last read Page {state.lastPage} of {state.totalPages}
                </Text>
                <ProgressBar progress={state.progressPercent} height={6} />
              </GlassCard>
            </Pressable>
          ))
        )
      ) : null}

      {tab === 'bookmarks' ? (
        library.bookmarks.length === 0 ? (
          <EmptyState
            title="No Bookmarks Yet"
            description="Tap the bookmark icon while reading any chapter."
          />
        ) : (
          library.bookmarks.map((b) => (
            <GlassCard key={b.id} style={styles.rowCard}>
              <View style={styles.rowMain}>
                <Ionicons name="bookmark" size={18} color={THEME.colors.crimsonGlow} />
                <View style={styles.rowText}>
                  <Text style={styles.itemTitle}>{b.label}</Text>
                  <Text style={styles.itemMeta}>Page {b.pageNumber}</Text>
                </View>
                <IconButton
                  icon="trash-outline"
                  variant="crimson"
                  accessibilityLabel="Delete bookmark"
                  onPress={() => onRemoveBookmark(b.id)}
                />
              </View>
            </GlassCard>
          ))
        )
      ) : null}

      {tab === 'downloads' ? (
        library.downloadedResources.length === 0 ? (
          <EmptyState
            title="No Offline Resources"
            description="Only openly licensed (CC BY) resources can be downloaded for offline study."
          />
        ) : (
          library.downloadedResources.map(({ resource }) => (
            <GlassCard key={resource.id} style={styles.rowCard}>
              <View style={styles.rowMain}>
                <Pressable onPress={() => onOpenResource(resource)} style={styles.rowText}>
                  <Text style={styles.itemTitle}>{resource.title}</Text>
                  <Text style={styles.itemMeta}>Saved locally • {resource.licenseInfo}</Text>
                </Pressable>
                <IconButton
                  icon="trash-outline"
                  variant="crimson"
                  accessibilityLabel="Remove offline download"
                  onPress={() => onRemoveDownload(resource.id)}
                />
              </View>
            </GlassCard>
          ))
        )
      ) : null}

      {tab === 'notes' ? (
        library.annotations.length === 0 ? (
          <EmptyState
            title="No Personal Notes"
            description="Add highlights and personal notes inside the Smart Reader."
          />
        ) : (
          library.annotations.map((a) => (
            <GlassCard key={a.id} style={styles.rowCard}>
              <View style={styles.rowMain}>
                <View style={styles.rowText}>
                  <Text style={styles.itemMeta}>Page {a.pageNumber}</Text>
                  {a.highlightText ? (
                    <Text style={styles.highlightText}>“{a.highlightText}”</Text>
                  ) : null}
                  <Text style={styles.itemTitle}>{a.noteText}</Text>
                </View>
                <IconButton
                  icon="trash-outline"
                  variant="crimson"
                  accessibilityLabel="Delete note"
                  onPress={() => onRemoveAnnotation(a.id)}
                />
              </View>
            </GlassCard>
          ))
        )
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: THEME.spacing.md,
    gap: THEME.spacing.md,
    paddingBottom: THEME.spacing.xxl,
  },
  tabsRow: {
    gap: 8,
  },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
  },
  tabPillActive: {
    backgroundColor: THEME.colors.crimson,
    borderColor: THEME.colors.crimsonGlow,
  },
  tabText: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.nav,
    fontSize: 12,
  },
  tabTextActive: {
    color: THEME.colors.textPrimary,
  },
  itemCard: {
    gap: 6,
  },
  rowCard: {
    paddingVertical: 4,
  },
  rowMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  itemTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 14,
  },
  itemMeta: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 11.5,
  },
  highlightText: {
    color: THEME.colors.orangeGlow,
    fontFamily: THEME.fonts.bodyMedium,
    fontSize: 12,
  },
});
