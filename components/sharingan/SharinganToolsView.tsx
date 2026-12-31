import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { SectionTitle } from '@/components/common';
import { THEME } from '@/constants/theme';
import type { StudyTool } from '@/services/api/aiService';

export interface SharinganToolsViewProps {
  onSelectTool: (tool: StudyTool, promptPrefix: string) => void;
  onScanImage: () => void;
  onAnalyzeDocument: () => void;
}

const TOOL_CARDS: {
  key: StudyTool | 'image_solver' | 'doc_analyzer';
  title: string;
  desc: string;
  icon: keyof typeof Ionicons.glyphMap;
  accent: string;
  promptPrefix: string;
}[] = [
  {
    key: 'topic_explainer',
    title: 'Topic Explainer',
    desc: 'Clear conceptual breakdowns with real-world examples.',
    icon: 'bulb-outline',
    accent: THEME.colors.crimsonGlow,
    promptPrefix: 'Explain this topic clearly: ',
  },
  {
    key: 'study_guide',
    title: 'Study Guide Generator',
    desc: 'Structured roadmap, prerequisites & study checklist.',
    icon: 'map-outline',
    accent: THEME.colors.purpleGlow,
    promptPrefix: 'Create a complete study guide for: ',
  },
  {
    key: 'chapter_summarizer',
    title: 'Chapter Summarizer',
    desc: 'Condense long chapters into crisp revision points.',
    icon: 'book-outline',
    accent: THEME.colors.orangeGlow,
    promptPrefix: 'Summarize this chapter: ',
  },
  {
    key: 'practice_questions',
    title: 'Practice Question Generator',
    desc: 'Graded practice drills with hints & solutions.',
    icon: 'help-circle-outline',
    accent: THEME.colors.goldGlow,
    promptPrefix: 'Generate 5 practice questions for: ',
  },
  {
    key: 'flashcards',
    title: 'Flashcard Generator',
    desc: 'Active-recall Q&A cards for rapid memorization.',
    icon: 'layers-outline',
    accent: THEME.colors.cyan,
    promptPrefix: 'Create active-recall flashcards for: ',
  },
  {
    key: 'formula_explainer',
    title: 'Formula Explainer',
    desc: 'Symbol breakdown, SI units & worked derivations.',
    icon: 'calculator-outline',
    accent: THEME.colors.crimsonGlow,
    promptPrefix: 'Explain this formula with units and an example: ',
  },
  {
    key: 'image_solver',
    title: 'Image Question Solver',
    desc: 'Upload a question photo for step-by-step help.',
    icon: 'scan-outline',
    accent: THEME.colors.purpleGlow,
    promptPrefix: '',
  },
  {
    key: 'doc_analyzer',
    title: 'Document Analyzer',
    desc: 'Upload PDF or notes to summarize & extract concepts.',
    icon: 'document-attach-outline',
    accent: THEME.colors.orangeGlow,
    promptPrefix: '',
  },
];

export function SharinganToolsView({
  onSelectTool,
  onScanImage,
  onAnalyzeDocument,
}: SharinganToolsViewProps) {
  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <SectionTitle
        title="AI Study Tools"
        subtitle="Select a specialized Sharingan Sensei tool"
        accent="crimson"
      />

      <View style={styles.grid}>
        {TOOL_CARDS.map((card) => (
          <Pressable
            key={card.key}
            onPress={() => {
              if (card.key === 'image_solver') {
                onScanImage();
              } else if (card.key === 'doc_analyzer') {
                onAnalyzeDocument();
              } else {
                onSelectTool(card.key, card.promptPrefix);
              }
            }}
            style={({ pressed }) => [
              styles.card,
              { borderColor: card.accent },
              pressed && styles.pressed,
            ]}
          >
            <LinearGradient
              colors={['rgba(255,255,255,0.06)', 'rgba(18,14,28,0.92)']}
              style={StyleSheet.absoluteFill}
            />
            <View style={[styles.iconBox, { borderColor: card.accent }]}>
              <Ionicons name={card.icon} size={22} color={card.accent} />
            </View>
            <Text style={styles.title}>{card.title}</Text>
            <Text style={styles.desc}>{card.desc}</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: THEME.spacing.md,
    gap: THEME.spacing.md,
    paddingBottom: THEME.spacing.xxl,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: THEME.spacing.sm,
  },
  card: {
    width: '48%',
    flexGrow: 1,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    padding: THEME.spacing.md,
    gap: 8,
    overflow: 'hidden',
    minHeight: 140,
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: THEME.colors.deepBlack,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 13.5,
  },
  desc: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 12,
    lineHeight: 17,
  },
});
