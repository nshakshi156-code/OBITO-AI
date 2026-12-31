import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { KamuiCinematicBackground } from '@/components/animations';
import { GlassCard } from '@/components/cards';
import {
  CustomHeader,
  EmptyState,
  ErrorMessage,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '@/components/common';
import { ModuleIdentityBanner } from '@/components/common/ModuleIdentityBanner';
import { FONT_FAMILIES, THEME } from '@/constants/theme';
import { apiRequest } from '@/services/api/client';
import { useAppStore } from '@/stores/useAppStore';

interface ForgeTrack {
  id: 'code' | 'app' | 'innovation' | 'creative' | 'ai';
  title: string;
  tagline: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  targetRoute: string;
  actionLabel: string;
}

const FORGE_TRACKS: ForgeTrack[] = [
  {
    id: 'code',
    title: 'CODE FORGE',
    tagline: 'Algorithms & Sandboxed Execution',
    description: 'Build, test, and debug Python & JavaScript programs inside the Training Ground Coding Lab.',
    icon: 'code-slash-outline',
    targetRoute: '/modules/training-ground',
    actionLabel: 'Launch Code Lab',
  },
  {
    id: 'app',
    title: 'APP FORGE',
    tagline: 'Product & UI Architecture',
    description: 'Design app blueprints, screen flows, and component specs synced with your student workspace.',
    icon: 'layers-outline',
    targetRoute: '/modules/scrolls',
    actionLabel: 'Open Blueprints',
  },
  {
    id: 'innovation',
    title: 'INNOVATION FORGE',
    tagline: 'STEM & Robotics Prototypes',
    description: 'Combine Physics, Electronics, and Robotics simulations to prototype real-world engineering solutions.',
    icon: 'hardware-chip-outline',
    targetRoute: '/modules/training-ground',
    actionLabel: 'Open Engineering Labs',
  },
  {
    id: 'creative',
    title: 'CREATIVE FORGE',
    tagline: 'Visual Mind Maps & Study Scrolls',
    description: 'Create visual mind maps, flashcards, and structured study materials for deeper retention.',
    icon: 'color-wand-outline',
    targetRoute: '/modules/scrolls',
    actionLabel: 'Open Creative Studio',
  },
  {
    id: 'ai',
    title: 'AI FORGE',
    tagline: 'Prompt Engineering & AI Tutoring',
    description: 'Craft custom study workflows with Sharingan AI and Socratic reasoning sessions.',
    icon: 'sparkles-outline',
    targetRoute: '/modules/sharingan-ai',
    actionLabel: 'Open AI Forge',
  },
];

export default function ForgeModeScreen() {
  const router = useRouter();
  const student = useAppStore((s) => s.student);

  const [query, setQuery] = useState('');
  const [selectedForge, setSelectedForge] = useState<ForgeTrack>(FORGE_TRACKS[0]);
  const [projectTitle, setProjectTitle] = useState('');
  const [projectNotes, setProjectNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [successText, setSuccessText] = useState<string | null>(null);

  const filteredTracks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return FORGE_TRACKS;
    return FORGE_TRACKS.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.tagline.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
    );
  }, [query]);

  const handleSaveBlueprint = async () => {
    if (saving) return;
    setErrorText(null);
    setSuccessText(null);
    if (projectTitle.trim().length < 3) {
      setErrorText('Please enter a project title (at least 3 characters).');
      return;
    }
    setSaving(true);
    try {
      await apiRequest('/central/modules/forge-mode/state', {
        method: 'PUT',
        body: {
          state: {
            forgeId: selectedForge.id,
            title: projectTitle.trim(),
            notes: projectNotes.trim(),
            authorUsername: student.username,
            updatedAt: new Date().toISOString(),
          },
        },
      });
      setSuccessText(`Saved "${projectTitle.trim()}" to ${selectedForge.title}.`);
      setProjectTitle('');
      setProjectNotes('');
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to save Forge blueprint.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer padded={false}>
      <KamuiCinematicBackground atmosphere="lab" />
      <CustomHeader
        title="FORGE MODE"
        subtitle="Code • App • Innovation • Creative • AI"
        showBackButton
        onBackPress={() => router.back()}
      />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <ModuleIdentityBanner
          badge="MODULE 17 • CREATION STUDIO"
          title="OBITO AI FORGE MODE"
          subtitle="Five specialized creation studios unified with your authenticated Shinobi profile."
          icon="flame-outline"
          accent="crimson"
          primaryActionLabel={`Open ${selectedForge.title}`}
          onPrimaryAction={() => router.push(selectedForge.targetRoute as never)}
        />

        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search Forge studios..."
          placeholderTextColor={THEME.colors.textMuted}
          accessibilityLabel="Search Forge studios"
          style={styles.searchInput}
        />

        {filteredTracks.length === 0 ? (
          <EmptyState
            title="No Matching Forge Studio"
            description="Try another keyword such as Code, App, Innovation, Creative, or AI."
          />
        ) : (
          <View style={styles.trackList}>
            {filteredTracks.map((track) => {
              const active = selectedForge.id === track.id;
              return (
                <GlassCard
                  key={track.id}
                  style={[
                    styles.trackCard,
                    active && { borderColor: THEME.colors.crimsonGlow },
                  ]}
                >
                  <View style={styles.trackHeader}>
                    <Pressable
                      onPress={() => setSelectedForge(track)}
                      accessibilityRole="button"
                      accessibilityLabel={track.title}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}
                    >
                      <Ionicons
                        name={track.icon}
                        size={20}
                        color={active ? THEME.colors.crimsonGlow : THEME.colors.purpleGlow}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.trackTitle}>{track.title}</Text>
                        <Text style={styles.trackTagline}>{track.tagline}</Text>
                      </View>
                    </Pressable>
                    <SecondaryButton
                      title={track.actionLabel}
                      onPress={() => router.push(track.targetRoute as never)}
                    />
                  </View>
                  <Pressable onPress={() => setSelectedForge(track)}>
                    <Text style={styles.trackDesc}>{track.description}</Text>
                  </Pressable>
                </GlassCard>
              );
            })}
          </View>
        )}

        <GlassCard style={styles.formCard}>
          <Text style={styles.formTitle}>Save {selectedForge.title} Blueprint</Text>
          {errorText ? <ErrorMessage message={errorText} onRetry={() => setErrorText(null)} /> : null}
          {successText ? <Text style={styles.successText}>{successText}</Text> : null}

          <TextInput
            value={projectTitle}
            onChangeText={setProjectTitle}
            placeholder="Blueprint title (e.g. Kinematics Simulator)"
            placeholderTextColor={THEME.colors.textMuted}
            accessibilityLabel="Blueprint title"
            style={styles.input}
          />
          <TextInput
            value={projectNotes}
            onChangeText={setProjectNotes}
            placeholder="Architecture notes or goals (optional)"
            placeholderTextColor={THEME.colors.textMuted}
            multiline
            accessibilityLabel="Blueprint notes"
            style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
          />
          <PrimaryButton
            title={saving ? 'Saving Blueprint...' : 'Save to Shinobi Workspace'}
            onPress={() => void handleSaveBlueprint()}
            disabled={saving}
            style={{ minHeight: 48 }}
          />
        </GlassCard>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: 16,
    gap: 16,
    paddingBottom: 40,
    width: '100%',
    maxWidth: 920,
    alignSelf: 'center',
  },
  searchInput: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: 'rgba(18, 14, 28, 0.82)',
    color: THEME.colors.textPrimary,
    fontFamily: FONT_FAMILIES.body,
    paddingHorizontal: 16,
  },
  trackList: {
    gap: 16,
  },
  trackCard: {
    gap: 8,
  },
  trackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  trackTitle: {
    fontFamily: FONT_FAMILIES.displayBold,
    fontSize: 15,
    color: THEME.colors.textPrimary,
  },
  trackTagline: {
    fontFamily: FONT_FAMILIES.bodySemiBold,
    fontSize: 12,
    color: THEME.colors.purpleGlow,
  },
  trackDesc: {
    fontFamily: FONT_FAMILIES.body,
    fontSize: 13,
    color: THEME.colors.textSecondary,
    lineHeight: 19,
  },
  formCard: {
    gap: 12,
  },
  formTitle: {
    fontFamily: FONT_FAMILIES.displayBold,
    fontSize: 16,
    color: THEME.colors.textPrimary,
  },
  input: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    backgroundColor: THEME.colors.surfaceElevated,
    color: THEME.colors.textPrimary,
    fontFamily: FONT_FAMILIES.body,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  successText: {
    fontFamily: FONT_FAMILIES.bodySemiBold,
    fontSize: 13,
    color: THEME.colors.success,
  },
});
