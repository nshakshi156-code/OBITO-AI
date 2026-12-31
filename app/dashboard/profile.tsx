import React, { useCallback, useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { KamuiCinematicBackground } from '@/components/animations';
import { GlassCard, GlowingCard } from '@/components/cards';
import {
  CharacterAvatar,
  CustomHeader,
  PrimaryButton,
  RankBadge,
  ScreenContainer,
  SecondaryButton,
  SectionTitle,
} from '@/components/common';
import { THEME } from '@/constants/theme';
import { useFirebaseAuth } from '@/services/firebase/AuthProvider';
import { validateDisplayName, validateUsernameFormat } from '@/services/firebase/identityContracts';
import {
  deleteProfilePhotoFromStorage,
  pickProfileImage,
  uploadProfilePhotoToFirebaseStorage,
} from '@/services/firebase/profilePhotoService';
import {
  fetchStudentProfile,
  updateStudentProfileApi,
  type StudentProfilePayload,
} from '@/services/firebase/studentProfileService';
import { checkUsernameAvailability, claimOrChangeUsername } from '@/services/firebase/usernameService';
import { useAppStore } from '@/stores/useAppStore';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, signOut } = useFirebaseAuth();
  const student = useAppStore((s) => s.student);
  const onboarding = useAppStore((s) => s.onboarding);
  const clearProtectedSessionState = useAppStore((s) => s.clearProtectedSessionState);

  const [profileDoc, setProfileDoc] = useState<StudentProfilePayload | null>(null);
  const [photoUploadPct, setPhotoUploadPct] = useState<number | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editFullName, setEditFullName] = useState('');
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [usernameStatus, setUsernameStatus] = useState<{
    state: 'idle' | 'checking' | 'available' | 'taken' | 'invalid' | 'error';
    message?: string;
  }>({ state: 'idle' });
  const [editClassGrade, setEditClassGrade] = useState('');
  const [editSchoolName, setEditSchoolName] = useState('');
  const [editEducationBoard, setEditEducationBoard] = useState('');
  const [editCountry, setEditCountry] = useState('');
  const [editLanguage, setEditLanguage] = useState('English');
  const [editSubjectsText, setEditSubjectsText] = useState('');
  const [editGoalsText, setEditGoalsText] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [unsavedWarning, setUnsavedWarning] = useState(false);
  const [usernameChangeConfirmation, setUsernameChangeConfirmation] = useState(false);

  const [logoutModalVisible, setLogoutModalVisible] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const syncStoreFromProfile = useCallback((sp: StudentProfilePayload) => {
    setProfileDoc(sp);
    useAppStore.setState((state) => ({
      onboardingCompleted: Boolean(sp.onboardingCompleted),
      student: {
        ...state.student,
        fullName: sp.fullName || state.student.fullName,
        displayName: sp.displayName || sp.fullName || state.student.displayName,
        username: sp.normalizedUsername || sp.username || state.student.username,
        photoURL: sp.photoURL ?? state.student.photoURL,
        classGrade: sp.classGrade || state.student.classGrade,
        schoolName: sp.schoolName,
        educationBoard: sp.educationBoard,
        country: sp.country,
        preferredLanguage: sp.preferredLanguage || state.student.preferredLanguage,
        favouriteSubjects: sp.favouriteSubjects,
        learningGoals: sp.learningGoals,
      },
    }));
  }, []);

  useEffect(() => {
    let mounted = true;
    void fetchStudentProfile()
      .then((res) => {
        if (mounted && res.studentProfile) {
          syncStoreFromProfile(res.studentProfile);
        }
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [syncStoreFromProfile]);

  const currentPhotoUrl = profileDoc?.photoURL ?? student.photoURL ?? null;
  const currentUsername = profileDoc?.normalizedUsername || profileDoc?.username || student.username || 'shinobi';
  const currentFullName = profileDoc?.fullName || student.fullName || 'Shinobi Student';
  const currentDisplayName = profileDoc?.displayName || student.displayName || currentFullName;
  const currentClassGrade = profileDoc?.classGrade || student.classGrade || onboarding?.educationLevel || 'Not set';
  const currentSchool = profileDoc?.schoolName || student.schoolName;
  const currentBoard = profileDoc?.educationBoard || student.educationBoard || onboarding?.educationBoard;
  const currentCountry = profileDoc?.country || student.country;
  const currentSubjects =
    (profileDoc?.favouriteSubjects?.length ? profileDoc.favouriteSubjects : undefined) ??
    student.favouriteSubjects ??
    onboarding?.subjects ??
    [];
  const currentGoals =
    (profileDoc?.learningGoals?.length ? profileDoc.learningGoals : undefined) ??
    student.learningGoals ??
    onboarding?.learningGoals ??
    [];
  const currentLanguage =
    profileDoc?.preferredLanguage || student.preferredLanguage || onboarding?.preferredLanguage || 'English';

  const openEditModal = () => {
    setStatusBanner(null);
    setEditFullName(currentFullName);
    setEditDisplayName(currentDisplayName);
    setEditUsername(currentUsername);
    setUsernameStatus({ state: 'idle' });
    setEditClassGrade(currentClassGrade === 'Not set' ? '' : currentClassGrade);
    setEditSchoolName(currentSchool ?? '');
    setEditEducationBoard(currentBoard ?? '');
    setEditCountry(currentCountry ?? '');
    setEditLanguage(currentLanguage);
    setEditSubjectsText(currentSubjects.join(', '));
    setEditGoalsText(currentGoals.join(', '));
    setUnsavedWarning(false);
    setUsernameChangeConfirmation(false);
    setEditModalVisible(true);
  };

  const hasUnsavedChanges =
    editFullName.trim() !== currentFullName ||
    editDisplayName.trim() !== currentDisplayName ||
    editUsername.trim().toLowerCase() !== currentUsername.toLowerCase() ||
    editClassGrade.trim() !== (currentClassGrade === 'Not set' ? '' : currentClassGrade) ||
    editSchoolName.trim() !== (currentSchool ?? '') ||
    editEducationBoard.trim() !== (currentBoard ?? '') ||
    editCountry.trim() !== (currentCountry ?? '') ||
    editLanguage.trim() !== currentLanguage ||
    editSubjectsText.trim() !== currentSubjects.join(', ') ||
    editGoalsText.trim() !== currentGoals.join(', ');

  const handleRequestCloseEdit = () => {
    if (hasUnsavedChanges && !unsavedWarning) {
      setUnsavedWarning(true);
      return;
    }
    setUnsavedWarning(false);
    setEditModalVisible(false);
  };

  useEffect(() => {
    if (!editModalVisible) return;
    const trimmed = editUsername.trim().toLowerCase();
    if (!trimmed || trimmed === currentUsername.toLowerCase()) return;
    const local = validateUsernameFormat(trimmed);
    if (!local.valid) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setUsernameStatus({ state: 'checking', message: 'Checking availability...' });
      try {
        const res = await checkUsernameAvailability(trimmed);
        if (cancelled) return;
        setUsernameStatus(
          res.available
            ? { state: 'available', message: `@${res.normalizedUsername} is available` }
            : { state: 'taken', message: res.message || 'Username is already taken.' }
        );
      } catch (err) {
        if (cancelled) return;
        setUsernameStatus({
          state: 'error',
          message: err instanceof Error ? err.message : 'Unable to check username.',
        });
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [currentUsername, editModalVisible, editUsername]);

  const handleChangePhoto = async () => {
    setStatusBanner(null);
    try {
      const picked = await pickProfileImage();
      if (!picked) return;
      setPhotoUploadPct(0);
      const url = await uploadProfilePhotoToFirebaseStorage({
        uid: user?.uid,
        uri: picked.uri,
        mimeType: picked.mimeType,
        onProgress: (pct) => setPhotoUploadPct(pct),
      });
      setPhotoUploadPct(null);
      const updated = await updateStudentProfileApi({ photoURL: url });
      syncStoreFromProfile(updated.studentProfile);
      setStatusBanner({ type: 'success', text: 'Profile photo updated.' });
    } catch (err) {
      setPhotoUploadPct(null);
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update profile photo.',
      });
    }
  };

  const handleRemovePhoto = async () => {
    setStatusBanner(null);
    try {
      await deleteProfilePhotoFromStorage(user?.uid);
      const updated = await updateStudentProfileApi({ photoURL: null });
      syncStoreFromProfile(updated.studentProfile);
      setStatusBanner({ type: 'success', text: 'Profile photo removed.' });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to remove profile photo.',
      });
    }
  };

  const handleSaveEditProfile = async () => {
    if (savingProfile) return;
    if (editFullName.trim().length < 2) {
      setStatusBanner({ type: 'error', text: 'Full name must be at least 2 characters.' });
      return;
    }
    const displayNameCheck = validateDisplayName(editDisplayName);
    if (!displayNameCheck.valid) {
      setStatusBanner({ type: 'error', text: displayNameCheck.reason || 'Invalid display name.' });
      return;
    }
    if (!editClassGrade.trim()) {
      setStatusBanner({ type: 'error', text: 'Class / Grade is required.' });
      return;
    }
    if (!editLanguage.trim()) {
      setStatusBanner({ type: 'error', text: 'Preferred language is required.' });
      return;
    }

    const usernameChanged =
      editUsername.trim() !== '' &&
      editUsername.trim().toLowerCase() !== currentUsername.toLowerCase();
    if (usernameChanged && !usernameChangeConfirmation) {
      setUsernameChangeConfirmation(true);
      return;
    }

    setSavingProfile(true);
    setStatusBanner(null);
    try {
      const trimmedUser = editUsername.trim().toLowerCase();
      if (trimmedUser && trimmedUser !== currentUsername.toLowerCase()) {
        await claimOrChangeUsername(trimmedUser);
      }

      const parsedSubjects = editSubjectsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const parsedGoals = editGoalsText
        .split(',')
        .map((g) => g.trim())
        .filter(Boolean);

      const updated = await updateStudentProfileApi({
        fullName: editFullName.trim(),
        displayName: editDisplayName.trim(),
        classGrade: editClassGrade.trim(),
        preferredLanguage: editLanguage.trim(),
        schoolName: editSchoolName.trim(),
        educationBoard: editEducationBoard.trim(),
        country: editCountry.trim(),
        favouriteSubjects: parsedSubjects,
        learningGoals: parsedGoals,
      });

      syncStoreFromProfile(updated.studentProfile);
      setEditModalVisible(false);
      setStatusBanner({ type: 'success', text: 'Profile updated successfully.' });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update profile.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleConfirmLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await signOut();
      clearProtectedSessionState();
      setLogoutModalVisible(false);
      router.replace('/auth');
    } finally {
      setLoggingOut(false);
    }
  };

  const level = Math.max(1, Math.floor(student.xp / 500) + 1);

  return (
    <ScreenContainer padded={false}>
      <KamuiCinematicBackground atmosphere="dashboard" />
      <CustomHeader
        title="SHINOBI IDENTITY"
        subtitle="Student Profile"
        showBackButton
      />

      <ScreenContainer scrollable padded={false} edges={['left', 'right']} style={styles.transparentBg}>
        <View style={styles.content}>
          {statusBanner ? (
            <GlassCard style={styles.bannerCard}>
              <Text
                style={{
                  color: statusBanner.type === 'success' ? THEME.colors.success : THEME.colors.error,
                  fontFamily: THEME.fonts.bodyMedium,
                  fontSize: 13,
                }}
              >
                {statusBanner.text}
              </Text>
            </GlassCard>
          ) : null}

          {/* 1. Profile photo -> 2. Username directly BELOW -> 3. Full name */}
          <GlowingCard variant="crimson" style={styles.identityCard}>
            <View style={styles.avatarBlock}>
              <CharacterAvatar
                size={104}
                level={level}
                source={currentPhotoUrl ? { uri: currentPhotoUrl } : undefined}
              />
              <Text style={styles.username}>@{currentUsername}</Text>
              <Text style={styles.name}>{currentDisplayName}</Text>
              {currentDisplayName !== currentFullName ? (
                <Text style={styles.emailText}>{currentFullName}</Text>
              ) : null}
              {user?.email ? <Text style={styles.emailText}>{user.email}</Text> : null}
              <RankBadge rank={student.shinobiRank} level={level} variant="orange" />
              <Text style={styles.xpSummary}>
                {student.shinobiRank} • {student.xp} XP • Level {level}
              </Text>
            </View>

            {photoUploadPct !== null ? (
              <Text style={styles.uploadProgress}>Uploading photo... {photoUploadPct}%</Text>
            ) : null}

            <View style={styles.photoBtnRow}>
              <SecondaryButton
                title="CHANGE PROFILE PHOTO"
                icon={<Ionicons name="camera-outline" size={16} color={THEME.colors.purpleGlow} />}
                onPress={() => void handleChangePhoto()}
                style={{ flex: 1 }}
              />
              {currentPhotoUrl ? (
                <SecondaryButton
                  title="Remove"
                  onPress={() => void handleRemovePhoto()}
                />
              ) : null}
            </View>
          </GlowingCard>

          {/* 4. Class / Grade -> 5. School info -> 6. Subjects -> 7. Goals -> 8. Language */}
          <SectionTitle title="Academic Identity" accent="purple" />
          <GlassCard style={styles.prefCard}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>CLASS / GRADE</Text>
              <Text style={styles.infoValue}>{currentClassGrade}</Text>
            </View>

            {currentSchool || currentBoard || currentCountry ? (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>SCHOOL INFORMATION</Text>
                <Text style={styles.infoValue}>
                  {[currentSchool, currentBoard, currentCountry].filter(Boolean).join(' • ')}
                </Text>
              </View>
            ) : null}

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>FAVOURITE SUBJECTS</Text>
              <Text style={styles.infoValue}>
                {currentSubjects.length ? currentSubjects.join(', ') : 'None selected'}
              </Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>LEARNING GOALS</Text>
              <Text style={styles.infoValue}>
                {currentGoals.length ? currentGoals.join(', ') : 'None selected'}
              </Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>PREFERRED LANGUAGE</Text>
              <Text style={styles.infoValue}>{currentLanguage}</Text>
            </View>
          </GlassCard>

          <PrimaryButton
            title="EDIT PROFILE"
            icon={<Ionicons name="create-outline" size={18} color="#FFFFFF" />}
            onPress={openEditModal}
            style={{ minHeight: 48 }}
          />

          <SecondaryButton
            title="SETTINGS"
            icon={<Ionicons name="settings-outline" size={18} color={THEME.colors.purpleGlow} />}
            onPress={() => router.push('/settings' as never)}
            style={{ minHeight: 48 }}
          />

          <SecondaryButton
            title="LOGOUT"
            icon={<Ionicons name="log-out-outline" size={18} color={THEME.colors.crimsonGlow} />}
            onPress={() => setLogoutModalVisible(true)}
            style={{ minHeight: 48 }}
          />
        </View>
      </ScreenContainer>

      {/* Edit Profile Modal */}
      <Modal
        visible={editModalVisible}
        transparent
        animationType="slide"
        onRequestClose={handleRequestCloseEdit}
      >
        <View style={styles.modalOverlay}>
          <GlowingCard variant="purple" style={styles.editModalCard}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              <Text style={styles.modalTitle}>Edit Shinobi Profile</Text>

              <Text style={styles.inputLabel}>FULL NAME *</Text>
              <TextInput
                value={editFullName}
                onChangeText={setEditFullName}
                placeholder="Full Name"
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.input}
              />

              <Text style={styles.inputLabel}>DISPLAY NAME *</Text>
              <TextInput
                value={editDisplayName}
                onChangeText={setEditDisplayName}
                placeholder="Creative nickname or public name"
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.input}
              />

              <Text style={styles.inputLabel}>USERNAME (A5 SECURE CHANGE)</Text>
              <TextInput
                value={editUsername}
                onChangeText={(val) => {
                  setEditUsername(val);
                  const trimmed = val.trim().toLowerCase();
                  if (!trimmed || trimmed === currentUsername.toLowerCase()) {
                    setUsernameStatus({ state: 'idle' });
                  } else {
                    const local = validateUsernameFormat(trimmed);
                    setUsernameStatus(
                      local.valid
                        ? { state: 'checking', message: 'Checking availability...' }
                        : { state: 'invalid', message: local.reason }
                    );
                  }
                }}
                autoCapitalize="none"
                placeholder="Username"
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.input}
              />
              {usernameStatus.state !== 'idle' && usernameStatus.message ? (
                <Text
                  style={{
                    color:
                      usernameStatus.state === 'available'
                        ? THEME.colors.success
                        : usernameStatus.state === 'checking'
                        ? THEME.colors.silverMuted
                        : THEME.colors.error,
                    fontSize: 12,
                  }}
                >
                  {usernameStatus.message}
                </Text>
              ) : null}

              <Text style={styles.inputLabel}>CLASS / GRADE *</Text>
              <TextInput
                value={editClassGrade}
                onChangeText={setEditClassGrade}
                placeholder="e.g. Grade 10"
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.input}
              />

              <Text style={styles.inputLabel}>PREFERRED LANGUAGE *</Text>
              <TextInput
                value={editLanguage}
                onChangeText={setEditLanguage}
                placeholder="e.g. English"
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.input}
              />

              <Text style={styles.inputLabel}>SCHOOL NAME (OPTIONAL)</Text>
              <TextInput
                value={editSchoolName}
                onChangeText={setEditSchoolName}
                placeholder="School Name"
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.input}
              />

              <Text style={styles.inputLabel}>EDUCATION BOARD (OPTIONAL)</Text>
              <TextInput
                value={editEducationBoard}
                onChangeText={setEditEducationBoard}
                placeholder="e.g. CBSE"
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.input}
              />

              <Text style={styles.inputLabel}>COUNTRY (OPTIONAL)</Text>
              <TextInput
                value={editCountry}
                onChangeText={setEditCountry}
                placeholder="e.g. India"
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.input}
              />

              <Text style={styles.inputLabel}>FAVOURITE SUBJECTS (COMMA SEPARATED)</Text>
              <TextInput
                value={editSubjectsText}
                onChangeText={setEditSubjectsText}
                placeholder="Mathematics, Physics, Computer Science"
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.input}
              />

              <Text style={styles.inputLabel}>LEARNING GOALS (COMMA SEPARATED)</Text>
              <TextInput
                value={editGoalsText}
                onChangeText={setEditGoalsText}
                placeholder="Build strong fundamentals"
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.input}
              />

              {usernameChangeConfirmation ? (
                <GlassCard style={{ gap: 8 }}>
                  <Text style={{ color: THEME.colors.orangeGlow, fontSize: 13 }}>
                    Change your username from @{currentUsername} to @{editUsername.trim()}?
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <SecondaryButton
                      title="Keep Current"
                      onPress={() => setUsernameChangeConfirmation(false)}
                      style={{ flex: 1, minHeight: 48 }}
                    />
                    <PrimaryButton
                      title="Confirm & Save"
                      onPress={() => void handleSaveEditProfile()}
                      disabled={savingProfile}
                      style={{ flex: 1, minHeight: 48 }}
                    />
                  </View>
                </GlassCard>
              ) : null}

              {unsavedWarning ? (
                <GlassCard style={{ gap: 8 }}>
                  <Text style={{ color: THEME.colors.orangeGlow, fontSize: 13 }}>
                    You have unsaved changes. Discard them?
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <SecondaryButton
                      title="Keep Editing"
                      onPress={() => setUnsavedWarning(false)}
                      style={{ flex: 1, minHeight: 48 }}
                    />
                    <PrimaryButton
                      title="Discard"
                      onPress={() => {
                        setUnsavedWarning(false);
                        setEditModalVisible(false);
                      }}
                      style={{ flex: 1, minHeight: 48 }}
                    />
                  </View>
                </GlassCard>
              ) : null}

              <View style={styles.modalActions}>
                <SecondaryButton
                  title="Cancel"
                  onPress={handleRequestCloseEdit}
                  disabled={savingProfile}
                  style={{ flex: 1, minHeight: 48 }}
                />
                <PrimaryButton
                  title={savingProfile ? 'Saving...' : 'Save Changes'}
                  onPress={() => void handleSaveEditProfile()}
                  disabled={
                    savingProfile ||
                    usernameStatus.state === 'taken' ||
                    usernameStatus.state === 'invalid'
                  }
                  style={{ flex: 1 }}
                />
              </View>
            </ScrollView>
          </GlowingCard>
        </View>
      </Modal>

      {/* Logout Confirmation Modal */}
      <Modal
        visible={logoutModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setLogoutModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <GlowingCard variant="crimson" style={styles.logoutModalCard}>
            <Text style={styles.modalTitle}>Confirm Logout</Text>
            <Text style={styles.modalBody}>
              Are you sure you want to sign out of @{currentUsername}?
            </Text>
            <View style={styles.modalActions}>
              <SecondaryButton
                title="Cancel"
                onPress={() => setLogoutModalVisible(false)}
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
  transparentBg: {
    backgroundColor: 'transparent',
  },
  content: {
    padding: THEME.spacing.md,
    gap: THEME.spacing.md,
    paddingBottom: THEME.spacing.xxl,
  },
  bannerCard: {
    paddingVertical: THEME.spacing.sm,
  },
  identityCard: {
    gap: THEME.spacing.md,
  },
  avatarBlock: {
    alignItems: 'center',
    gap: 6,
  },
  username: {
    color: THEME.colors.crimsonGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 15,
    marginTop: 6,
  },
  name: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: THEME.fontSizes.xl,
    textAlign: 'center',
  },
  emailText: {
    color: THEME.colors.textSecondary,
    fontFamily: THEME.fonts.body,
    fontSize: 13,
  },
  xpSummary: {
    color: THEME.colors.purpleGlow,
    fontFamily: THEME.fonts.bodySemiBold,
    fontSize: 12,
  },
  uploadProgress: {
    color: THEME.colors.purpleGlow,
    fontFamily: THEME.fonts.bodyMedium,
    fontSize: 12,
    textAlign: 'center',
  },
  photoBtnRow: {
    flexDirection: 'row',
    gap: THEME.spacing.sm,
  },
  prefCard: {
    gap: THEME.spacing.md,
  },
  infoRow: {
    gap: 2,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
    paddingBottom: THEME.spacing.sm,
  },
  infoLabel: {
    color: THEME.colors.purpleGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
    letterSpacing: 1,
  },
  infoValue: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.bodyMedium,
    fontSize: 14,
    lineHeight: 20,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 4, 9, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: THEME.spacing.md,
  },
  editModalCard: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '88%',
  },
  logoutModalCard: {
    width: '100%',
    maxWidth: 400,
    gap: THEME.spacing.md,
  },
  modalTitle: {
    fontFamily: THEME.fonts.displayBold,
    fontSize: 18,
    color: THEME.colors.textPrimary,
  },
  modalBody: {
    fontFamily: THEME.fonts.body,
    fontSize: 14,
    color: THEME.colors.textSecondary,
    lineHeight: 20,
  },
  inputLabel: {
    color: THEME.colors.purpleGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
    letterSpacing: 1,
  },
  input: {
    backgroundColor: THEME.colors.surfaceElevated,
    borderColor: THEME.colors.purpleBorder,
    borderWidth: 1,
    borderRadius: THEME.radius.md,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    paddingHorizontal: THEME.spacing.md,
    paddingVertical: THEME.spacing.sm,
  },
  modalActions: {
    flexDirection: 'row',
    gap: THEME.spacing.sm,
    marginTop: THEME.spacing.sm,
  },
});
