import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { GlassCard } from '@/components/cards';
import { EmptyState, IconButton, RichAiMessageText } from '@/components/common';
import { THEME } from '@/constants/theme';
import type { AiConversation } from '@/services/api/aiService';
import type { SavedExplanation } from '@/stores/useAppStore';

export interface SharinganHistoryViewProps {
  conversations: AiConversation[];
  savedExplanations: SavedExplanation[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectConversation: (conv: AiConversation) => void;
  onRenameConversation: (id: string, title: string) => void;
  onDeleteConversation: (id: string) => void;
  onNewConversation: () => void;
  onCopyText: (text: string) => void;
  onRemoveSaved: (id: string) => void;
}

export function SharinganHistoryView({
  conversations,
  savedExplanations,
  searchQuery,
  onSearchChange,
  onSelectConversation,
  onRenameConversation,
  onDeleteConversation,
  onNewConversation,
  onCopyText,
  onRemoveSaved,
}: SharinganHistoryViewProps) {
  const [tab, setTab] = useState<'conversations' | 'saved'>('conversations');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.tabRow}>
        <Pressable
          onPress={() => setTab('conversations')}
          style={[styles.tabPill, tab === 'conversations' && styles.tabPillActive]}
        >
          <Text style={[styles.tabText, tab === 'conversations' && styles.tabTextActive]}>
            Conversations ({conversations.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setTab('saved')}
          style={[styles.tabPill, tab === 'saved' && styles.tabPillActive]}
        >
          <Text style={[styles.tabText, tab === 'saved' && styles.tabTextActive]}>
            Saved ({savedExplanations.length})
          </Text>
        </Pressable>
      </View>

      {tab === 'conversations' ? (
        <>
          <View style={styles.searchRow}>
            <Ionicons name="search-outline" size={16} color={THEME.colors.silverMuted} />
            <TextInput
              value={searchQuery}
              onChangeText={onSearchChange}
              placeholder="Search study history..."
              placeholderTextColor={THEME.colors.textMuted}
              style={styles.searchInput}
            />
            <IconButton
              icon="add"
              variant="crimson"
              rounded
              accessibilityLabel="New conversation"
              onPress={onNewConversation}
            />
          </View>

          {conversations.length === 0 ? (
            <EmptyState
              title="No Study History"
              description="Your saved Sharingan AI study sessions will appear here."
              actionLabel="New Conversation"
              onAction={onNewConversation}
            />
          ) : (
            <View style={styles.list}>
              {conversations.map((conv) => (
                <GlassCard key={conv.id} style={styles.itemCard}>
                  {renamingId === conv.id ? (
                    <View style={styles.renameRow}>
                      <TextInput
                        value={renameText}
                        onChangeText={setRenameText}
                        style={styles.renameInput}
                        placeholder="Conversation title"
                        placeholderTextColor={THEME.colors.textMuted}
                      />
                      <IconButton
                        icon="checkmark"
                        variant="crimson"
                        accessibilityLabel="Save title"
                        onPress={() => {
                          if (renameText.trim()) {
                            onRenameConversation(conv.id, renameText.trim());
                            setRenamingId(null);
                            setRenameText('');
                          }
                        }}
                      />
                    </View>
                  ) : (
                    <View style={styles.itemRow}>
                      <Pressable
                        onPress={() => onSelectConversation(conv)}
                        style={styles.itemMain}
                      >
                        <Text numberOfLines={1} style={styles.itemTitle}>
                          {conv.title}
                        </Text>
                        <Text style={styles.itemMeta}>
                          {conv.subject} • {conv.language}
                        </Text>
                      </Pressable>
                      <IconButton
                        icon="pencil-outline"
                        variant="glass"
                        accessibilityLabel="Rename"
                        onPress={() => {
                          setRenamingId(conv.id);
                          setRenameText(conv.title);
                        }}
                      />
                      <IconButton
                        icon="trash-outline"
                        variant="crimson"
                        accessibilityLabel="Delete"
                        onPress={() => onDeleteConversation(conv.id)}
                      />
                    </View>
                  )}
                </GlassCard>
              ))}
            </View>
          )}
        </>
      ) : savedExplanations.length === 0 ? (
        <EmptyState
          title="No Saved Explanations"
          description="Tap Save on any Sharingan AI response in Chat to keep it here for quick revision."
        />
      ) : (
        <View style={styles.list}>
          {savedExplanations.map((item) => (
            <GlassCard key={item.id} style={styles.savedCard}>
              <View style={styles.savedTop}>
                <Text style={styles.savedTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <View style={styles.savedActions}>
                  <IconButton
                    icon="copy-outline"
                    variant="glass"
                    accessibilityLabel="Copy explanation"
                    onPress={() => onCopyText(item.content)}
                  />
                  <IconButton
                    icon="trash-outline"
                    variant="crimson"
                    accessibilityLabel="Remove saved explanation"
                    onPress={() => onRemoveSaved(item.id)}
                  />
                </View>
              </View>
              <RichAiMessageText content={item.content} />
            </GlassCard>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: THEME.spacing.md,
    gap: THEME.spacing.md,
    paddingBottom: THEME.spacing.xxl,
  },
  tabRow: {
    flexDirection: 'row',
    gap: THEME.spacing.sm,
  },
  tabPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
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
    fontSize: 13,
  },
  tabTextActive: {
    color: THEME.colors.textPrimary,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
    backgroundColor: THEME.colors.charcoal,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    paddingLeft: 14,
    paddingRight: 4,
    height: 50,
  },
  searchInput: {
    flex: 1,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: 14,
  },
  list: {
    gap: THEME.spacing.sm,
  },
  itemCard: {
    paddingVertical: 2,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.xs,
  },
  itemMain: {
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
    fontSize: 11,
  },
  renameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
  },
  renameInput: {
    flex: 1,
    height: 40,
    backgroundColor: THEME.colors.deepBlack,
    borderRadius: THEME.radius.sm,
    borderWidth: 1,
    borderColor: THEME.colors.crimsonBorder,
    paddingHorizontal: 10,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
  },
  savedCard: {
    gap: THEME.spacing.sm,
  },
  savedTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: THEME.spacing.sm,
  },
  savedTitle: {
    flex: 1,
    color: THEME.colors.orangeGlow,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 14,
  },
  savedActions: {
    flexDirection: 'row',
    gap: THEME.spacing.xs,
  },
});
