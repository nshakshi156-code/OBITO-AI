import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { KamuiCinematicBackground } from '@/components/animations';
import { GlassCard, GlowingCard } from '@/components/cards';
import {
  CustomHeader,
  ErrorMessage,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
  SectionTitle,
} from '@/components/common';
import {
  ACCENT_PRESETS,
  FONT_FAMILIES,
  KAMUI_NIGHTFALL,
  THEME,
  type AccentPresetKey,
  type IntensityMode,
  type VisualQuality,
} from '@/constants/theme';
import { AccessibilitySettingsPanel } from '@/components/settings/AccessibilitySettingsPanel';
import { useVisualPreferencesStore } from '@/stores/useVisualPreferencesStore';
import { notificationApiService } from '@/services/api/notificationService';
import { useFirebaseAuth } from '@/services/firebase/AuthProvider';
import { resendVerificationEmail, sendResetEmail } from '@/services/firebase/firebaseAuth';
import { firestoreService } from '@/services/firebase/firestoreService';
import { useAppStore } from '@/stores/useAppStore';

export default function SettingsScreen() {
  const router = useRouter();
  const { status, user, signOut } = useFirebaseAuth();
  const student = useAppStore((s) => s.student);
  const clearProtectedSessionState = useAppStore((s) => s.clearProtectedSessionState);

  const animationsEnabled = useVisualPreferencesStore((s) => s.backgroundAnimations);
  const setAnimationsEnabled = useVisualPreferencesStore((s) => s.setBackgroundAnimations);
  const particlesEnabled = useVisualPreferencesStore((s) => s.particlesEnabled);
  const setParticlesEnabled = useVisualPreferencesStore((s) => s.setParticlesEnabled);
  const reducedMotion = useVisualPreferencesStore((s) => s.reducedMotionOverride);
  const setReducedMotion = useVisualPreferencesStore((s) => s.setReducedMotionOverride);
  const accentPreset = useVisualPreferencesStore((s) => s.accentPreset);
  const setAccentPreset = useVisualPreferencesStore((s) => s.setAccentPreset);
  const visualQuality = useVisualPreferencesStore((s) => s.visualQuality);
  const setVisualQuality = useVisualPreferencesStore((s) => s.setVisualQuality);
  const intensityMode = useVisualPreferencesStore((s) => s.intensityMode);
  const setIntensityMode = useVisualPreferencesStore((s) => s.setIntensityMode);
  const [largeReadableText, setLargeReadableText] = useState(false);
  const [learningReminders, setLearningReminders] = useState(true);
  const [missionNotifs, setMissionNotifs] = useState(true);
  const [achievementNotifs, setAchievementNotifs] = useState(true);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  if (status === 'unauthenticated') {
    return <Redirect href="/auth" />;
  }

  const handlePasswordReset = async () => {
    if (!user?.email || busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await sendResetEmail(user.email);
      setFeedback({
        type: 'success',
        text: `Password reset email sent to ${user.email}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to send password reset email.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await resendVerificationEmail();
      setFeedback({ type: 'success', text: 'Verification email sent.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to send verification email.',
      });
    } finally {
      setBusy(false);
    }
  };

  const syncNotificationPref = async (patch: {
    learning_reminder?: boolean;
    mission_update?: boolean;
    achievement?: boolean;
  }) => {
    try {
      await notificationApiService.updatePreferences(patch);
    } catch {
      // Non-fatal in offline mode
    }
  };

  const handleConfirmLogout = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await signOut();
      clearProtectedSessionState();
      setLogoutModalOpen(false);
      router.replace('/auth');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDeleteRequest = async () => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      if (user?.uid && firestoreService.isReady()) {
        await firestoreService.setUserDoc('users', user.uid, user.uid, {
          uid: user.uid,
          deletionRequestedAt: new Date().toISOString(),
        });
      }
      await signOut();
      clearProtectedSessionState();
      setDeleteModalOpen(false);
      router.replace('/auth');
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to process deletion request.',
      });
      setDeleteModalOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const fontSizeAdjust = largeReadableText ? 2 : 0;

  return (
    <ScreenContainer padded={false}>
      <KamuiCinematicBackground atmosphere="dashboard" />
      <CustomHeader
        title="ACADEMY SETTINGS"
        subtitle="Account • Appearance • Privacy"
        showBackButton
        onBackPress={() => router.back()}
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        {feedback ? (
          feedback.type === 'error' ? (
            <ErrorMessage message={feedback.text} onRetry={() => setFeedback(null)} />
          ) : (
            <GlassCard style={styles.successBanner}>
              <Text style={styles.successText}>{feedback.text}</Text>
            </GlassCard>
          )
        ) : null}

        {/* ACCOUNT */}
        <SectionTitle title="Account" accent="crimson" />
        <GlassCard style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.label}>EMAIL</Text>
            <Text style={[styles.value, { fontSize: 14 + fontSizeAdjust }]}>
              {user?.email || 'Not signed in'}
            </Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>USERNAME</Text>
            <Text style={[styles.value, { fontSize: 14 + fontSizeAdjust }]}>
              @{student.username || 'shinobi'}
            </Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>SIGN-IN METHODS</Text>
            <Text style={[styles.value, { fontSize: 14 + fontSizeAdjust }]}>
              {user?.providerIds?.length ? user.providerIds.join(', ') : 'password'}
            </Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>EMAIL VERIFICATION</Text>
            <Text
              style={[
                styles.value,
                {
                  color: user?.emailVerified ? THEME.colors.success : THEME.colors.orangeGlow,
                  fontSize: 14 + fontSizeAdjust,
                },
              ]}
            >
              {user?.emailVerified ? 'Verified' : 'Pending Verification'}
            </Text>
          </View>

          {user && !user.emailVerified ? (
            <SecondaryButton
              title="Resend Verification Email"
              onPress={() => void handleResendVerification()}
              disabled={busy}
              style={{ minHeight: 48 }}
            />
          ) : null}

          <PrimaryButton
            title="Change Password (Send Reset Email)"
            onPress={() => void handlePasswordReset()}
            disabled={busy || !user?.email}
            style={{ minHeight: 48 }}
          />
        </GlassCard>

        {/* APPEARANCE */}
        <SectionTitle title="Appearance" accent="purple" />
        <GlassCard style={styles.card}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.switchTitle, { fontSize: 14 + fontSizeAdjust }]}>
                Shinobi Dark Theme
              </Text>
              <Text style={styles.switchDesc}>Deep black, crimson, and dimensional purple UI</Text>
            </View>
            <Text style={styles.activeTag}>ACTIVE</Text>
          </View>

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.switchTitle, { fontSize: 14 + fontSizeAdjust }]}>
                Cinematic Animations
              </Text>
              <Text style={styles.switchDesc}>Kamui portal, embers, and glowing accents</Text>
            </View>
            <Switch
              value={animationsEnabled}
              onValueChange={setAnimationsEnabled}
              accessibilityLabel="Toggle cinematic animations"
            />
          </View>

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.switchTitle, { fontSize: 14 + fontSizeAdjust }]}>
                Ember Particles
              </Text>
              <Text style={styles.switchDesc}>Floating atmospheric embers across immersive views</Text>
            </View>
            <Switch
              value={particlesEnabled}
              onValueChange={setParticlesEnabled}
              accessibilityLabel="Toggle ember particles"
            />
          </View>

          <View style={{ gap: 8, paddingTop: 4 }}>
            <Text style={styles.label}>ACCENT THEME</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {(Object.keys(ACCENT_PRESETS) as AccentPresetKey[]).map((key) => {
                const preset = ACCENT_PRESETS[key];
                const selected = accentPreset === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => setAccentPreset(key)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: selected ? preset.primary : KAMUI_NIGHTFALL.colors.glassStroke,
                      backgroundColor: selected ? preset.muted : 'rgba(11,11,20,0.72)',
                    }}
                  >
                    <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: preset.primary }} />
                    <Text style={{ fontFamily: FONT_FAMILIES.nav, fontSize: 11.5, color: selected ? '#FFFFFF' : '#C2C2D2' }}>
                      {preset.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.label, { marginTop: 6 }]}>VISUAL QUALITY & INTENSITY</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {(['LOW', 'MEDIUM', 'HIGH'] as VisualQuality[]).map((q) => (
                <Pressable
                  key={q}
                  onPress={() => setVisualQuality(q)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: visualQuality === q ? ACCENT_PRESETS[accentPreset].primary : KAMUI_NIGHTFALL.colors.glassStroke,
                    backgroundColor: visualQuality === q ? ACCENT_PRESETS[accentPreset].muted : 'rgba(11,11,20,0.72)',
                  }}
                >
                  <Text style={{ fontFamily: FONT_FAMILIES.nav, fontSize: 11, color: '#F8F8FC' }}>{q}</Text>
                </Pressable>
              ))}
              {(['IMMERSIVE', 'FOCUS'] as IntensityMode[]).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setIntensityMode(m)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: intensityMode === m ? '#8B5CF6' : KAMUI_NIGHTFALL.colors.glassStroke,
                    backgroundColor: intensityMode === m ? 'rgba(139,92,246,0.22)' : 'rgba(11,11,20,0.72)',
                  }}
                >
                  <Text style={{ fontFamily: FONT_FAMILIES.nav, fontSize: 11, color: '#F8F8FC' }}>{m}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </GlassCard>

        {/* NOTIFICATIONS */}
        <AccessibilitySettingsPanel />
        <SectionTitle title="Notifications" accent="crimson" />
        <GlassCard style={styles.card}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.switchTitle, { fontSize: 14 + fontSizeAdjust }]}>
                Learning Reminders
              </Text>
              <Text style={styles.switchDesc}>Daily scheduled study session nudges</Text>
            </View>
            <Switch
              value={learningReminders}
              onValueChange={(val) => {
                setLearningReminders(val);
                void syncNotificationPref({ learning_reminder: val });
              }}
              accessibilityLabel="Toggle learning reminders"
            />
          </View>

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.switchTitle, { fontSize: 14 + fontSizeAdjust }]}>
                Mission Notifications
              </Text>
              <Text style={styles.switchDesc}>Daily & weekly Shinobi Mission alerts</Text>
            </View>
            <Switch
              value={missionNotifs}
              onValueChange={(val) => {
                setMissionNotifs(val);
                void syncNotificationPref({ mission_update: val });
              }}
              accessibilityLabel="Toggle mission notifications"
            />
          </View>

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.switchTitle, { fontSize: 14 + fontSizeAdjust }]}>
                Achievement Notifications
              </Text>
              <Text style={styles.switchDesc}>Rank-ups, badges, and XP milestones</Text>
            </View>
            <Switch
              value={achievementNotifs}
              onValueChange={(val) => {
                setAchievementNotifs(val);
                void syncNotificationPref({ achievement: val });
              }}
              accessibilityLabel="Toggle achievement notifications"
            />
          </View>
        </GlassCard>

        {/* ACCESSIBILITY */}
        <SectionTitle title="Accessibility" accent="purple" />
        <GlassCard style={styles.card}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.switchTitle, { fontSize: 14 + fontSizeAdjust }]}>
                Reduced Motion
              </Text>
              <Text style={styles.switchDesc}>Minimize continuous motion and parallax</Text>
            </View>
            <Switch
              value={reducedMotion}
              onValueChange={(val) => {
                setReducedMotion(val);
                if (val) setAnimationsEnabled(false);
              }}
              accessibilityLabel="Toggle reduced motion"
            />
          </View>

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.switchTitle, { fontSize: 14 + fontSizeAdjust }]}>
                Enhanced Text Readability
              </Text>
              <Text style={styles.switchDesc}>Increase body copy size with WCAG AA contrast</Text>
            </View>
            <Switch
              value={largeReadableText}
              onValueChange={setLargeReadableText}
              accessibilityLabel="Toggle enhanced text readability"
            />
          </View>
        </GlassCard>

        {/* PRIVACY & SECURITY */}
        <SectionTitle title="Privacy & Security" accent="crimson" />
        <GlassCard style={styles.card}>
          <Text style={styles.privacyNote}>
            Your profile and photo are isolated by your Firebase UID (`users/{'{uid}'}` and
            `profile-images/{'{uid}'}`). Passwords are never stored in Firestore.
          </Text>
          <SecondaryButton
            title="Sign Out"
            icon={<Ionicons name="log-out-outline" size={18} color={THEME.colors.crimsonGlow} />}
            onPress={() => setLogoutModalOpen(true)}
            style={{ minHeight: 48 }}
          />
          <SecondaryButton
            title="Request Account Deletion"
            icon={<Ionicons name="trash-outline" size={18} color={THEME.colors.error} />}
            onPress={() => setDeleteModalOpen(true)}
            style={{ minHeight: 48 }}
          />
        </GlassCard>
      </ScrollView>

      {/* Logout Confirmation Modal */}
      <Modal
        visible={logoutModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLogoutModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <GlowingCard variant="crimson" style={styles.modalCard}>
            <Text style={styles.modalTitle}>Confirm Sign Out</Text>
            <Text style={styles.modalBody}>
              Sign out of @{student.username || 'shinobi'}? You will need to sign in again to access
              protected modules.
            </Text>
            <View style={styles.modalActions}>
              <SecondaryButton
                title="Cancel"
                onPress={() => setLogoutModalOpen(false)}
                disabled={busy}
                style={{ flex: 1, minHeight: 48 }}
              />
              <PrimaryButton
                title={busy ? 'Signing Out...' : 'Sign Out'}
                onPress={() => void handleConfirmLogout()}
                disabled={busy}
                style={{ flex: 1, minHeight: 48 }}
              />
            </View>
          </GlowingCard>
        </View>
      </Modal>

      {/* Account Deletion Confirmation Modal */}
      <Modal
        visible={deleteModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <GlowingCard variant="crimson" style={styles.modalCard}>
            <Text style={styles.modalTitle}>Request Account Deletion</Text>
            <Text style={styles.modalBody}>
              This will submit an account deletion request for @{student.username || 'shinobi'} and
              sign you out immediately.
            </Text>
            <View style={styles.modalActions}>
              <SecondaryButton
                title="Cancel"
                onPress={() => setDeleteModalOpen(false)}
                disabled={busy}
                style={{ flex: 1, minHeight: 48 }}
              />
              <PrimaryButton
                title={busy ? 'Submitting...' : 'Confirm Request'}
                onPress={() => void handleConfirmDeleteRequest()}
                disabled={busy}
                style={{ flex: 1, minHeight: 48 }}
              />
            </View>
          </GlowingCard>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: 16,
    gap: 16,
    paddingBottom: 40,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  successBanner: {
    paddingVertical: 12,
  },
  successText: {
    fontFamily: FONT_FAMILIES.bodySemiBold,
    fontSize: 13,
    color: THEME.colors.success,
  },
  card: {
    gap: 16,
  },
  row: {
    gap: 4,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
    paddingBottom: 8,
  },
  label: {
    fontFamily: FONT_FAMILIES.bodySemiBold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: THEME.colors.purpleGlow,
  },
  value: {
    fontFamily: FONT_FAMILIES.body,
    color: THEME.colors.textPrimary,
  },
  switchRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  switchTitle: {
    fontFamily: FONT_FAMILIES.bodySemiBold,
    color: THEME.colors.textPrimary,
  },
  switchDesc: {
    fontFamily: FONT_FAMILIES.body,
    fontSize: 12,
    color: THEME.colors.textSecondary,
  },
  activeTag: {
    fontFamily: FONT_FAMILIES.bodySemiBold,
    fontSize: 11,
    color: THEME.colors.crimsonGlow,
    letterSpacing: 1,
  },
  privacyNote: {
    fontFamily: FONT_FAMILIES.body,
    fontSize: 13,
    color: THEME.colors.textSecondary,
    lineHeight: 20,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 4, 9, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    gap: 16,
  },
  modalTitle: {
    fontFamily: FONT_FAMILIES.displayBold,
    fontSize: 18,
    color: THEME.colors.textPrimary,
  },
  modalBody: {
    fontFamily: FONT_FAMILIES.body,
    fontSize: 14,
    color: THEME.colors.textSecondary,
    lineHeight: 20,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 8,
  },
});
