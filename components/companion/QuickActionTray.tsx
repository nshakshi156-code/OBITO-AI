import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { FONT_FAMILIES } from '@/constants/theme';

export interface QuickActionItem {
  id: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  route?: string;
  prompt?: string;
}

const QUICK_ACTIONS: QuickActionItem[] = [
  { id: 'teach', label: 'Teach Me', icon: 'school-outline', prompt: 'Teach me one important concept clearly step by step.' },
  { id: 'explain', label: 'Explain Topic', icon: 'bulb-outline', prompt: 'Explain a topic I choose with an example.' },
  { id: 'doubt', label: 'Solve Doubt', icon: 'help-circle-outline', prompt: 'I have a study doubt. Help me solve it simply.' },
  { id: 'focus', label: 'Focus Mode', icon: 'shield-checkmark-outline', route: '/modules/focus-guard' },
  { id: 'plan', label: 'Study Plan', icon: 'calendar-outline', route: '/modules/shinobi-missions' },
  { id: 'quiz', label: 'Generate Quiz', icon: 'flash-outline', route: '/modules/tsukuyomi' },
  { id: 'lab', label: 'Virtual Lab', icon: 'flask-outline', route: '/modules/training-ground' },
  { id: 'forge', label: 'Game Forge', icon: 'game-controller-outline', route: '/modules/game-forge' },
  { id: 'progress', label: 'Progress', icon: 'stats-chart-outline', route: '/modules/rinnegan' },
  { id: 'revise', label: 'Revise Chapter', icon: 'repeat-outline', route: '/modules/curriculum' },
  { id: 'notes', label: 'Summarize Notes', icon: 'document-text-outline', route: '/modules/scrolls' },
  { id: 'board', label: 'Whiteboard', icon: 'easel-outline', route: '/modules/sharingan-ai' },
];

export interface QuickActionTrayProps {
  onNavigate: (route: string) => void;
  onPrompt: (prompt: string) => void;
}

export function QuickActionTray({ onNavigate, onPrompt }: QuickActionTrayProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.heading}>INTELLIGENT SHORTCUTS</Text>
      <View style={styles.grid}>
        {QUICK_ACTIONS.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => {
              if (item.route) onNavigate(item.route);
              else if (item.prompt) onPrompt(item.prompt);
            }}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}
          >
            <Ionicons name={item.icon} size={18} color="#FF304F" />
            <Text numberOfLines={1} style={styles.label}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'rgba(24, 27, 38, 0.86)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(248, 250, 252, 0.12)',
    padding: 12,
    gap: 10,
  },
  heading: {
    fontFamily: FONT_FAMILIES.nav,
    fontSize: 11,
    letterSpacing: 1.8,
    color: '#ADB5C5',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tile: {
    minWidth: '30%',
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: 'rgba(16, 18, 27, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(225, 29, 54, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
    gap: 4,
  },
  tilePressed: {
    opacity: 0.78,
    transform: [{ scale: 0.97 }],
  },
  label: {
    fontFamily: FONT_FAMILIES.bodyMedium,
    fontSize: 10.5,
    color: '#F8FAFC',
  },
});
