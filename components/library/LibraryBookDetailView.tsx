import React from 'react';
import { Linking, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { GlassCard, GlowingCard } from '@/components/cards';
import { PrimaryButton, SecondaryButton, SectionTitle } from '@/components/common';
import { THEME } from '@/constants/theme';
import type { LibraryResource } from '@/services/api/libraryService';

export interface LibraryBookDetailViewProps {
  resource: LibraryResource;
  isSaved: boolean;
  isDownloaded: boolean;
  downloading: boolean;
  onReadOnline: () => void;
  onToggleSave: () => void;
  onDownload: () => void;
}

export function LibraryBookDetailView({
  resource,
  isSaved,
  isDownloaded,
  downloading,
  onReadOnline,
  onToggleSave,
  onDownload,
}: LibraryBookDetailViewProps) {
  const handleShare = async () => {
    try {
      await Share.share({
        message: `${resource.title} (${resource.grade} • ${resource.subject})\nSource: ${resource.sourceUrl}`,
      });
    } catch {
      // Ignore share cancellation
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      {/* Cover + Title Header */}
      <GlowingCard variant="purple">
        <View style={styles.heroRow}>
          <LinearGradient
            colors={[resource.coverAccent, THEME.colors.charcoal]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.coverBox}
          >
            <Ionicons name="book" size={34} color={THEME.colors.textPrimary} />
            <Text style={styles.coverFormat}>{resource.fileFormat}</Text>
          </LinearGradient>

          <View style={styles.heroInfo}>
            <Text style={styles.tagLine}>
              {resource.grade} • {resource.educationBoard} • {resource.subject}
            </Text>
            <Text style={styles.title}>{resource.title}</Text>
            <Text style={styles.author}>{resource.authorOrOrg}</Text>
            <Text style={styles.pubInfo}>
              {resource.publicationInfo} • {resource.language}
            </Text>
          </View>
        </View>
      </GlowingCard>

      {/* Primary Actions */}
      <View style={styles.actionsCol}>
        <PrimaryButton
          title={resource.fileFormat === 'PDF-LINK' ? 'Open Reader / Official Portal' : 'Read Online'}
          icon={<Ionicons name="book-outline" size={18} color={THEME.colors.textPrimary} />}
          onPress={onReadOnline}
        />

        {resource.fileFormat === 'PDF-LINK' ? (
          <SecondaryButton
            title="Visit Official Source URL"
            icon={<Ionicons name="open-outline" size={18} color={THEME.colors.purpleGlow} />}
            onPress={() => void Linking.openURL(resource.sourceUrl)}
          />
        ) : null}

        <View style={styles.secondaryRow}>
          <SecondaryButton
            title={isSaved ? 'Saved in Library' : 'Add to My Library'}
            icon={
              <Ionicons
                name={isSaved ? 'bookmark' : 'bookmark-outline'}
                size={16}
                color={THEME.colors.purpleGlow}
              />
            }
            onPress={onToggleSave}
            style={styles.flexBtn}
          />
          <SecondaryButton
            title="Share Link"
            icon={<Ionicons name="share-social-outline" size={16} color={THEME.colors.purpleGlow} />}
            onPress={() => void handleShare()}
            style={styles.flexBtn}
          />
        </View>

        {/* Only show Download where legally permitted */}
        {resource.downloadPermitted ? (
          <SecondaryButton
            title={isDownloaded ? 'Downloaded for Offline Reading ✓' : 'Download for Offline Reading'}
            loading={downloading}
            icon={<Ionicons name="cloud-download-outline" size={16} color={THEME.colors.crimsonGlow} />}
            onPress={onDownload}
          />
        ) : null}
      </View>

      {/* Description & Licensing */}
      <SectionTitle title="Resource Details" accent="crimson" />
      <GlassCard style={styles.detailCard}>
        <Text style={styles.description}>{resource.description}</Text>

        <View style={styles.metaLine}>
          <Text style={styles.metaKey}>Licence:</Text>
          <Text style={styles.metaVal}>{resource.licenseInfo}</Text>
        </View>
        <View style={styles.metaLine}>
          <Text style={styles.metaKey}>Source:</Text>
          <Text style={styles.metaVal}>{resource.sourceUrl}</Text>
        </View>
      </GlassCard>

      {/* Chapters */}
      <SectionTitle title="Chapters" accent="purple" />
      <GlassCard style={styles.detailCard}>
        {resource.chapters.map((ch, idx) => (
          <View key={ch} style={styles.chapterRow}>
            <Text style={styles.chapterIndex}>{idx + 1}.</Text>
            <Text style={styles.chapterText}>{ch}</Text>
          </View>
        ))}
      </GlassCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: THEME.spacing.md,
    gap: THEME.spacing.md,
    paddingBottom: THEME.spacing.xxl,
  },
  heroRow: {
    flexDirection: 'row',
    gap: THEME.spacing.md,
    alignItems: 'center',
  },
  coverBox: {
    width: 86,
    height: 116,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.colors.holographicBorder,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  coverFormat: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  heroInfo: {
    flex: 1,
    gap: 4,
  },
  tagLine: {
    color: THEME.colors.orangeGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
    letterSpacing: 0.6,
  },
  title: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 16,
  },
  author: {
    color: THEME.colors.silver,
    fontFamily: THEME.fonts.bodyMedium,
    fontSize: 12.5,
  },
  pubInfo: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 11,
  },
  actionsCol: {
    gap: THEME.spacing.sm,
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: THEME.spacing.sm,
  },
  flexBtn: {
    flex: 1,
  },
  detailCard: {
    gap: THEME.spacing.sm,
  },
  description: {
    color: THEME.colors.textSecondary,
    fontFamily: THEME.fonts.body,
    fontSize: 13.5,
    lineHeight: 20,
  },
  metaLine: {
    gap: 2,
    paddingTop: 4,
  },
  metaKey: {
    color: THEME.colors.purpleGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
  },
  metaVal: {
    color: THEME.colors.silver,
    fontFamily: THEME.fonts.body,
    fontSize: 12,
  },
  chapterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chapterIndex: {
    color: THEME.colors.crimsonGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 13,
  },
  chapterText: {
    flex: 1,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: 13,
  },
});
