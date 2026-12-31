import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GlassCard } from '@/components/cards';
import { EmptyState, RichAiMessageText, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import { ScrollFlashcard, ScrollNote, ScrollSummary } from '@/services/api/scrollsService';

export interface QuickRevisionViewProps {
  summaries: ScrollSummary[];
  flashcards: ScrollFlashcard[];
  notes: ScrollNote[];
  onOpenFlashcards: () => void;
  onOpenSummaries: () => void;
}

type RevisionTab = 'difficult' | 'formulas' | 'definitions' | 'summaries';

export function QuickRevisionView({
  summaries,
  flashcards,
  notes,
  onOpenFlashcards,
  onOpenSummaries,
}: QuickRevisionViewProps) {
  const [tab, setTab] = useState<RevisionTab>('difficult');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const difficultCards = flashcards.filter(
    (c) => c.status === 'needs_revision' || c.difficulty === 'difficult'
  );
  const formulaSummaries = summaries.filter((s) => s.summaryType === 'formula_sheet');
  const definitionSummaries = summaries.filter((s) => s.summaryType === 'definitions');

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <View style={styles.container}>
      <View style={styles.pillRow}>
        {(
          [
            { id: 'difficult', label: `Difficult (${difficultCards.length})` },
            { id: 'formulas', label: `Formulas (${formulaSummaries.length})` },
            { id: 'definitions', label: `Definitions (${definitionSummaries.length})` },
            { id: 'summaries', label: `All Summaries (${summaries.length})` },
          ] as const
        ).map((item) => (
          <Pressable
            key={item.id}
            onPress={() => setTab(item.id)}
            style={[styles.pill, tab === item.id && styles.pillActive]}
          >
            <Text style={styles.pillText}>{item.label}</Text>
          </Pressable>
        ))}
      </View>

      {tab === 'difficult' ? (
        difficultCards.length === 0 ? (
          <EmptyState
            title="No Difficult Topics Flagged"
            description="Cards marked 'Needs Revision' or rated 'Difficult' appear here for focused review."
          />
        ) : (
          difficultCards.map((card) => {
            const open = Boolean(revealedIds[card.id]);
            return (
              <GlassCard key={card.id} style={styles.revCard}>
                <View style={styles.revHeader}>
                  <Text style={styles.revTag}>
                    {card.subject} • {card.difficulty.toUpperCase()}
                  </Text>
                  <Pressable onPress={() => toggleReveal(card.id)}>
                    <Text style={styles.revealBtn}>{open ? 'Hide Answer' : 'Show Answer'}</Text>
                  </Pressable>
                </View>
                <Text style={styles.revQuestion}>{card.question}</Text>
                {open ? <Text style={styles.revAnswer}>{card.answer}</Text> : null}
                <View style={styles.revActions}>
                  <SecondaryButton
                    title="Clarify with Socrates"
                    onPress={() =>
                      router.push({
                        pathname: '/modules/obito-socrates',
                        params: { topic: `${card.subject}: ${card.chapter}` },
                      })
                    }
                    style={{ flex: 1 }}
                  />
                </View>
              </GlassCard>
            );
          })
        )
      ) : null}

      {tab === 'formulas' ? (
        formulaSummaries.length === 0 ? (
          <GlassCard style={styles.emptyActionCard}>
            <EmptyState
              title="No Formula Sheets Yet"
              description="Generate a 'Formula Sheet' in AI Summaries to keep key equations ready for quick revision."
            />
            <SecondaryButton title="Open AI Summary Generator" onPress={onOpenSummaries} />
          </GlassCard>
        ) : (
          formulaSummaries.map((s) => (
            <GlassCard key={s.id} style={styles.revCard}>
              <Text style={styles.revTitle}>{s.title}</Text>
              <RichAiMessageText content={s.content} />
            </GlassCard>
          ))
        )
      ) : null}

      {tab === 'definitions' ? (
        definitionSummaries.length === 0 ? (
          <GlassCard style={styles.emptyActionCard}>
            <EmptyState
              title="No Definition Sheets Yet"
              description="Generate 'Key Definitions' in AI Summaries to review core terminology."
            />
            <SecondaryButton title="Open AI Summary Generator" onPress={onOpenSummaries} />
          </GlassCard>
        ) : (
          definitionSummaries.map((s) => (
            <GlassCard key={s.id} style={styles.revCard}>
              <Text style={styles.revTitle}>{s.title}</Text>
              <RichAiMessageText content={s.content} />
            </GlassCard>
          ))
        )
      ) : null}

      {tab === 'summaries' ? (
        summaries.length === 0 && notes.length === 0 ? (
          <EmptyState
            title="Nothing to Revise Yet"
            description="Create Smart Notes or AI Summaries to build your quick revision deck."
          />
        ) : (
          <View style={{ gap: 10 }}>
            {summaries.map((s) => (
              <GlassCard key={s.id} style={styles.revCard}>
                <Text style={styles.revTag}>
                  {s.summaryType.replace('_', ' ').toUpperCase()} • {s.subject}
                </Text>
                <Text style={styles.revTitle}>{s.title}</Text>
                <RichAiMessageText content={s.content} />
              </GlassCard>
            ))}
            <Pressable onPress={onOpenFlashcards} style={styles.flashcardLink}>
              <Ionicons name="albums-outline" size={18} color={THEME.colors.purpleGlow} />
              <Text style={styles.flashcardLinkText}>Practice All Flashcards</Text>
            </Pressable>
          </View>
        )
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  pillActive: {
    backgroundColor: THEME.colors.crimsonMuted,
    borderColor: THEME.colors.crimsonGlow,
  },
  pillText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  revCard: { padding: 14, gap: 8 },
  revHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  revTag: {
    color: THEME.colors.purpleGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
    letterSpacing: 0.6,
  },
  revealBtn: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  revTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: THEME.fontSizes.md,
  },
  revQuestion: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.bodySemiBold,
    fontSize: THEME.fontSizes.sm,
    lineHeight: 20,
  },
  revAnswer: {
    color: THEME.colors.textSecondary,
    fontFamily: THEME.fonts.body,
    fontSize: THEME.fontSizes.sm,
    lineHeight: 20,
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
  },
  revActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  emptyActionCard: { padding: 14, gap: 10 },
  flashcardLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: THEME.colors.purpleMuted,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
  },
  flashcardLinkText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.sm },
});
