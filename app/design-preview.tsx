import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { LoadingAnimation } from '@/components/animations';
import { GlassCard, GlowingCard } from '@/components/cards';
import {
  CircularProgress,
  CustomHeader,
  EmptyState,
  ErrorMessage,
  IconButton,
  PrimaryButton,
  ProgressBar,
  ScreenContainer,
  SecondaryButton,
  SectionTitle,
} from '@/components/common';
import { CustomTabBar, type TabBarItem } from '@/components/navigation';
import { THEME } from '@/constants/theme';

const PREVIEW_TABS: TabBarItem[] = [
  { key: 'academy', label: 'Academy', icon: 'planet-outline', activeIcon: 'planet' },
  { key: 'scrolls', label: 'Scrolls', icon: 'book-outline', activeIcon: 'book' },
  { key: 'missions', label: 'Missions', icon: 'flash-outline', activeIcon: 'flash' },
  { key: 'profile', label: 'Shinobi', icon: 'person-outline', activeIcon: 'person' },
];

const COLOR_SWATCHES = [
  { name: 'Deep Black', hex: THEME.colors.deepBlack },
  { name: 'Charcoal', hex: THEME.colors.charcoal },
  { name: 'Crimson', hex: THEME.colors.crimson },
  { name: 'Purple', hex: THEME.colors.purple },
  { name: 'Silver', hex: THEME.colors.silver },
  { name: 'Text White', hex: THEME.colors.textPrimary },
];

export default function DesignPreviewScreen() {
  const [progress, setProgress] = useState(68);
  const [activeTab, setActiveTab] = useState('academy');
  const [buttonLoading, setButtonLoading] = useState(false);

  const adjustProgress = (delta: number) => {
    setProgress((prev) => Math.max(0, Math.min(100, prev + delta)));
  };

  return (
    <ScreenContainer scrollable withParticles padded={false}>
      <CustomHeader
        title="Design System"
        subtitle="Phase 02 • Hybrid UI Preview"
        showBackButton
        rightAction={
          <IconButton
            icon="sparkles-outline"
            variant="purple"
            rounded
            accessibilityLabel="Toggle loading demo"
            onPress={() => setButtonLoading((prev) => !prev)}
          />
        }
      />

      <View style={styles.content}>
        {/* 1. Color Palette */}
        <SectionTitle
          title="Color Palette"
          subtitle="Deep charcoal, crimson red, dimensional purple & silver"
          accent="crimson"
        />
        <GlassCard delay={40}>
          <View style={styles.swatchGrid}>
            {COLOR_SWATCHES.map((swatch) => (
              <View key={swatch.name} style={styles.swatchItem}>
                <View style={[styles.swatchBox, { backgroundColor: swatch.hex }]} />
                <Text style={styles.swatchName}>{swatch.name}</Text>
                <Text style={styles.swatchHex}>{swatch.hex}</Text>
              </View>
            ))}
          </View>
        </GlassCard>

        {/* 2. Typography */}
        <SectionTitle
          title="Typography"
          subtitle="Futuristic scale and hierarchy"
          accent="purple"
        />
        <GlassCard delay={80}>
          <View style={styles.stackGap}>
            <Text style={styles.typeDisplay}>OBITO AI</Text>
            <Text style={styles.typeHeading}>Heading • Shinobi Academy</Text>
            <Text style={styles.typeSubheading}>SUBHEADING • DIMENSIONAL UI</Text>
            <Text style={styles.typeBody}>
              Body • Clean, legible typography designed for extended mobile study sessions.
            </Text>
            <Text style={styles.typeCaption}>Caption • Metadata, timestamps & phase tags</Text>
          </View>
        </GlassCard>

        {/* 3. Buttons & Icon Styles */}
        <SectionTitle
          title="Buttons & Icons"
          subtitle="Spring press feedback & glowing accents"
          accent="crimson"
        />
        <GlassCard delay={120}>
          <View style={styles.stackGap}>
            <PrimaryButton
              title={buttonLoading ? 'Activating...' : 'Primary Action'}
              loading={buttonLoading}
              icon={<Ionicons name="flash" size={18} color={THEME.colors.textPrimary} />}
              onPress={() => setButtonLoading((prev) => !prev)}
            />
            <SecondaryButton
              title="Secondary Dimensional"
              icon={<Ionicons name="layers-outline" size={18} color={THEME.colors.purpleGlow} />}
              onPress={() => adjustProgress(10)}
            />
            <PrimaryButton title="Disabled State" disabled onPress={() => {}} />

            <View style={styles.iconRow}>
              <IconButton icon="grid-outline" variant="default" accessibilityLabel="Default icon" />
              <IconButton icon="flame-outline" variant="crimson" accessibilityLabel="Crimson icon" />
              <IconButton icon="planet-outline" variant="purple" accessibilityLabel="Purple icon" />
              <IconButton icon="shield-outline" variant="glass" rounded accessibilityLabel="Glass icon" />
            </View>
          </View>
        </GlassCard>

        {/* 4. Cards */}
        <SectionTitle
          title="Card Surfaces"
          subtitle="Glassmorphism & glowing dimensional borders"
          accent="purple"
        />
        <View style={styles.stackGap}>
          <GlowingCard variant="crimson" delay={160}>
            <Text style={styles.cardTitle}>Crimson Glowing Card</Text>
            <Text style={styles.cardBody}>
              Animated pulsing crimson border for high-priority missions and active lessons.
            </Text>
          </GlowingCard>

          <GlowingCard variant="purple" delay={200}>
            <Text style={styles.cardTitle}>Dimensional Purple Card</Text>
            <Text style={styles.cardBody}>
              Subtle purple aura for AI mentor insights and dimensional knowledge modules.
            </Text>
          </GlowingCard>

          <GlowingCard variant="dimensional" delay={240}>
            <Text style={styles.cardTitle}>Hybrid Dimensional Card</Text>
            <Text style={styles.cardBody}>
              Dual crimson-to-purple gradient border for featured Academy milestones.
            </Text>
          </GlowingCard>
        </View>

        {/* 5. Progress Indicators */}
        <SectionTitle
          title="Progress Indicators"
          subtitle="Interactive Reanimated linear & circular progress"
          accent="crimson"
          rightAction={
            <View style={styles.progressControls}>
              <IconButton
                icon="remove"
                variant="glass"
                accessibilityLabel="Decrease progress"
                onPress={() => adjustProgress(-15)}
                style={styles.smallIconBtn}
              />
              <IconButton
                icon="add"
                variant="crimson"
                accessibilityLabel="Increase progress"
                onPress={() => adjustProgress(15)}
                style={styles.smallIconBtn}
              />
            </View>
          }
        />
        <GlassCard delay={280}>
          <View style={styles.stackGap}>
            <ProgressBar progress={progress} label="Mastery Level" accent="dimensional" />
            <ProgressBar progress={Math.min(100, progress + 12)} label="Crimson Track" accent="crimson" />
            <ProgressBar progress={Math.max(0, progress - 18)} label="Purple Track" accent="purple" />

            <View style={styles.circularRow}>
              <CircularProgress progress={progress} accent="crimson" label="Focus" />
              <CircularProgress progress={Math.max(0, progress - 12)} accent="purple" label="Chakra" />
            </View>
          </View>
        </GlassCard>

        {/* 6. Loading & UI States */}
        <SectionTitle
          title="Loading & UI States"
          subtitle="Orbital loader, empty state & error banner"
          accent="purple"
        />
        <GlassCard delay={320}>
          <LoadingAnimation label="Synchronizing Dimensional Space..." />
        </GlassCard>

        <EmptyState
          title="No Scrolls Unlocked"
          description="Begin your training in the Shinobi Academy to unlock your first curriculum scroll."
          actionLabel="Reset Progress"
          onAction={() => setProgress(50)}
        />

        <ErrorMessage
          title="Connection Interrupted"
          message="Unable to reach the Academy node. Check your network and retry."
          onRetry={() => adjustProgress(0)}
        />

        {/* 7. Tab Bar Preview */}
        <SectionTitle
          title="Navigation Bar"
          subtitle={`Active Tab: ${activeTab.toUpperCase()}`}
          accent="crimson"
        />
        <CustomTabBar
          items={PREVIEW_TABS}
          activeKey={activeTab}
          onSelect={setActiveTab}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: THEME.spacing.lg,
    gap: THEME.spacing.md,
    paddingBottom: THEME.spacing.xxl,
  },
  stackGap: {
    gap: THEME.spacing.md,
  },
  swatchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: THEME.spacing.md,
  },
  swatchItem: {
    width: '30%',
    gap: 4,
  },
  swatchBox: {
    height: 40,
    borderRadius: THEME.radius.sm,
    borderWidth: 1,
    borderColor: THEME.colors.holographicBorder,
  },
  swatchName: {
    color: THEME.colors.textPrimary,
    fontSize: THEME.fontSizes.xs,
    fontWeight: THEME.fontWeights.semibold,
  },
  swatchHex: {
    color: THEME.colors.silverMuted,
    fontSize: 10,
  },
  typeDisplay: {
    color: THEME.colors.textPrimary,
    ...THEME.typography.display,
  },
  typeHeading: {
    color: THEME.colors.textPrimary,
    ...THEME.typography.heading,
  },
  typeSubheading: {
    color: THEME.colors.crimsonGlow,
    ...THEME.typography.subheading,
  },
  typeBody: {
    color: THEME.colors.silver,
    ...THEME.typography.body,
  },
  typeCaption: {
    color: THEME.colors.silverMuted,
    ...THEME.typography.caption,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: THEME.spacing.xs,
  },
  cardTitle: {
    color: THEME.colors.textPrimary,
    fontSize: THEME.fontSizes.md,
    fontWeight: THEME.fontWeights.bold,
    marginBottom: 4,
  },
  cardBody: {
    color: THEME.colors.silverMuted,
    fontSize: THEME.fontSizes.sm,
    lineHeight: 20,
  },
  progressControls: {
    flexDirection: 'row',
    gap: THEME.spacing.xs,
  },
  smallIconBtn: {
    width: 34,
    height: 34,
  },
  circularRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: THEME.spacing.sm,
  },
});
