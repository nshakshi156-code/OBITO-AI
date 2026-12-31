import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { KamuiCinematicBackground } from '@/components/animations/KamuiCinematicBackground';
import { LiveLoginScene } from '@/components/animations/LiveLoginScene';
import { ObitoAnimatedLogo } from '@/components/animations/ObitoAnimatedLogo';
import { GlowingCard } from '@/components/cards';
import { PrimaryButton, ScreenContainer, SecondaryButton, CharacterAvatar } from '@/components/common';
import { FONT_FAMILIES, THEME } from '@/constants/theme';
import { useFirebaseAuth } from '@/services/firebase/AuthProvider';
import { fetchStudentProfile } from '@/services/firebase/studentProfileService';
import { useAppStore } from '@/stores/useAppStore';

export default function WelcomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { status, user, signOut } = useFirebaseAuth();
  const student = useAppStore((s) => s.student);
  const clearProtectedSessionState = useAppStore((s) => s.clearProtectedSessionState);

  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [displayHandle, setDisplayHandle] = useState(student.username || 'shinobi');
  const [displayName, setDisplayName] = useState(user?.displayName || student.fullName || 'Shinobi');

  useEffect(() => {
    let mounted = true;
    if (status !== 'authenticated') return;

    void fetchStudentProfile()
      .then((res) => {
        if (!mounted || !res.studentProfile) return;
        const sp = res.studentProfile;
        if (sp.normalizedUsername || sp.username) {
          setDisplayHandle(sp.normalizedUsername || sp.username || 'shinobi');
        }
        if (sp.displayName || sp.fullName) {
          setDisplayName(sp.displayName || sp.fullName);
        }
        useAppStore.setState((state) => ({
          onboardingCompleted: Boolean(sp.onboardingCompleted),
          student: {
            ...state.student,
            fullName: sp.fullName || state.student.fullName,
            displayName: sp.displayName || sp.fullName || state.student.displayName,
            username: sp.normalizedUsername || sp.username || state.student.username,
          },
        }));
      })
      .catch(() => undefined);

    return () => {
      mounted = false;
    };
  }, [status]);

  if (status === 'unauthenticated') {
    return <Redirect href="/auth" />;
  }

  const handleConfirmLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await signOut();
      clearProtectedSessionState();
      setLogoutModalOpen(false);
      router.replace('/auth');
    } finally {
      setLoggingOut(false);
    }
  };

  const logoSize = width >= 768 ? 176 : 144;

  return (
    <ScreenContainer padded={false}>
      <KamuiCinematicBackground atmosphere="login" />
      <LiveLoginScene />

      {/* Top-Right Corner Username Pill & Profile Menu */}
      <View style={styles.topBar}>
        <View style={styles.brandTag}>
          <Text style={styles.brandTagText}>THE SHINOBI ACADEMY</Text>
        </View>

        <View style={styles.topRightWrap}>
          <Pressable
            onPress={() => setMenuOpen((prev) => !prev)}
            style={styles.usernamePill}
            accessibilityLabel="Open student profile menu"
          >
            <Ionicons name="person-circle-outline" size={20} color={THEME.colors.crimsonGlow} />
            <Text style={styles.usernameText}>@{displayHandle}</Text>
            <Ionicons
              name={menuOpen ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={THEME.colors.textSecondary}
            />
          </Pressable>

          {menuOpen ? (
            <View style={styles.dropdownMenu}>
              <Pressable
                onPress={() => {
                  setMenuOpen(false);
                  router.push('/dashboard/profile');
                }}
                style={styles.menuItem}
              >
                <Ionicons name="person-outline" size={16} color={THEME.colors.textPrimary} />
                <Text style={styles.menuItemText}>View Profile</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setMenuOpen(false);
                  router.push('/onboarding?edit=true');
                }}
                style={styles.menuItem}
              >
                <Ionicons name="settings-outline" size={16} color={THEME.colors.textPrimary} />
                <Text style={styles.menuItemText}>Account Settings</Text>
              </Pressable>
              <View style={styles.menuDivider} />
              <Pressable
                onPress={() => {
                  setMenuOpen(false);
                  setLogoutModalOpen(true);
                }}
                style={styles.menuItem}
              >
                <Ionicons name="log-out-outline" size={16} color={THEME.colors.crimsonGlow} />
                <Text style={[styles.menuItemText, { color: THEME.colors.crimsonGlow }]}>Logout</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </View>

      {/* Center Cinematic Welcome Hero */}
      <View style={styles.center}>
        <CharacterAvatar
          size={88}
          source={student.photoURL ? { uri: student.photoURL } : undefined}
        />
        <ObitoAnimatedLogo
          size={logoSize}
          showWordmark
          subtitle="SHINOBI AWAKENING COMPLETE"
          tagline="LEARN • TRAIN • EVOLVE"
        />

        <GlowingCard variant="crimson" style={styles.welcomeCard}>
          <Text style={styles.greeting}>Welcome, {displayName}</Text>
          <Text style={{ fontFamily: FONT_FAMILIES.nav, fontSize: 13, letterSpacing: 1.6, color: '#FFB34D', textAlign: 'center' }}>
            TRAIN YOUR MIND. MASTER YOUR FUTURE.
          </Text>
          <Text style={styles.subtitle}>
            Learn, practise and grow through your own personalised training journey inside OBITO AI.
          </Text>

          <Pressable
            onPress={() => router.replace('/dashboard')}
            style={({ pressed }) => [styles.startButtonWrap, pressed && styles.startPressed]}
            accessibilityRole="button"
            accessibilityLabel="Start Your Shinobi Journey"
          >
            <LinearGradient
              colors={['#B50932', '#FF174F', '#812BDB']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.startGradient}
            >
              <Ionicons name="flash" size={20} color="#FFFFFF" />
              <Text style={styles.startText}>START YOUR SHINOBI JOURNEY</Text>
              <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
            </LinearGradient>
          </Pressable>
        </GlowingCard>
      </View>

      {/* Logout Confirmation Dialog */}
      <Modal
        visible={logoutModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLogoutModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <GlowingCard variant="crimson" style={styles.modalCard}>
            <Text style={styles.modalTitle}>Confirm Logout</Text>
            <Text style={styles.modalBody}>
              Are you sure you want to sign out of @{displayHandle}? You will need to sign in again
              to access your Shinobi Academy progress.
            </Text>
            <View style={styles.modalActions}>
              <SecondaryButton
                title="Cancel"
                onPress={() => setLogoutModalOpen(false)}
                disabled={loggingOut}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title={loggingOut ? 'Signing Out...' : 'Logout'}
                onPress={() => void handleConfirmLogout()}
                disabled={loggingOut}
                style={{ flex: 1 }}
              />
            </View>
          </GlowingCard>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: THEME.spacing.lg,
    paddingTop: THEME.spacing.md,
    zIndex: 30,
  },
  brandTag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    backgroundColor: 'rgba(18, 14, 28, 0.78)',
  },
  brandTagText: {
    fontFamily: FONT_FAMILIES.nav,
    fontSize: 12,
    letterSpacing: 1.5,
    color: THEME.colors.textSecondary,
  },
  topRightWrap: {
    position: 'relative',
    alignItems: 'flex-end',
  },
  usernamePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
    borderColor: THEME.colors.crimsonBorder,
    backgroundColor: 'rgba(18, 14, 28, 0.88)',
  },
  usernameText: {
    fontFamily: FONT_FAMILIES.nav,
    fontSize: 14,
    color: THEME.colors.textPrimary,
  },
  dropdownMenu: {
    position: 'absolute',
    top: 46,
    right: 0,
    width: 196,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    backgroundColor: 'rgba(18, 14, 28, 0.96)',
    paddingVertical: 6,
    zIndex: 50,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  menuItemText: {
    fontFamily: FONT_FAMILIES.bodyMedium,
    fontSize: 14,
    color: THEME.colors.textPrimary,
  },
  menuDivider: {
    height: 1,
    backgroundColor: THEME.colors.border,
    marginVertical: 4,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: THEME.spacing.lg,
    gap: THEME.spacing.lg,
  },
  welcomeCard: {
    width: '100%',
    maxWidth: 540,
    alignItems: 'center',
    gap: THEME.spacing.md,
  },
  greeting: {
    fontFamily: FONT_FAMILIES.display,
    fontSize: 22,
    color: THEME.colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: FONT_FAMILIES.body,
    fontSize: 14,
    color: THEME.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 21,
  },
  startButtonWrap: {
    width: '100%',
    borderRadius: THEME.radius.lg,
    overflow: 'hidden',
    marginTop: THEME.spacing.sm,
    shadowColor: '#FF174F',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.65,
    shadowRadius: 18,
    elevation: 10,
  },
  startPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  startGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    paddingHorizontal: 22,
  },
  startText: {
    fontFamily: FONT_FAMILIES.display,
    fontSize: 15,
    letterSpacing: 1.2,
    color: '#FFFFFF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 4, 9, 0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: THEME.spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    gap: THEME.spacing.md,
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
    gap: THEME.spacing.sm,
    marginTop: THEME.spacing.xs,
  },
});
