import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Animated, { FadeInRight } from 'react-native-reanimated';

import { KamuiCinematicBackground } from '@/components/animations/KamuiCinematicBackground';
import { KamuiLoginBackdrop } from '@/components/animations/KamuiLoginBackdrop';
import { GlassCard, GlowingCard } from '@/components/cards';
import {
  CharacterAvatar,
  ErrorMessage,
  IconButton,
  PrimaryButton,
  ProgressBar,
  RankBadge,
  ScreenContainer,
  SecondaryButton,
} from '@/components/common';
import {
  EDUCATION_BOARDS,
  EDUCATION_LEVELS,
  EXAM_INTERESTS,
  getSubjectsForLevel,
  LEARNING_GOALS,
  LEARNING_STYLES,
  PREFERRED_LANGUAGES,
  STUDY_REMINDERS,
} from '@/constants/onboardingOptions';
import { ACCENT_PRESETS, KAMUI_NIGHTFALL, THEME, type AccentPresetKey } from '@/constants/theme';
import { useVisualPreferencesStore } from '@/stores/useVisualPreferencesStore';
import { useFirebaseAuth } from '@/services/firebase/AuthProvider';
import { loadPersistedSession } from '@/services/firebase/nativeSessionPersistence';
import { clearSignupDraft, getSignupDraft } from '@/services/firebase/firebaseAuth';
import { validateUsernameFormat } from '@/services/firebase/identityContracts';
import {
  pickProfileImage,
  uploadProfilePhotoToFirebaseStorage,
  type PickedProfileImage,
} from '@/services/firebase/profilePhotoService';
import {
  completeStudentOnboardingApi,
  fetchStudentProfile,
} from '@/services/firebase/studentProfileService';
import { checkUsernameAvailability } from '@/services/firebase/usernameService';
import { useAppStore } from '@/stores/useAppStore';

const TOTAL_STEPS = 8;

function toggleMultiValue(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export default function OnboardingScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ edit?: string }>();
  const isEditMode = params.edit === 'true';

  const { user } = useFirebaseAuth();
  const student = useAppStore((s) => s.student);
  const existingOnboarding = useAppStore((s) => s.onboarding);
  const saveOnboarding = useAppStore((s) => s.saveOnboarding);

  const [step, setStep] = useState(isEditMode ? 2 : 1);
  const draft = isEditMode ? undefined : getSignupDraft(user?.uid);
  const [fullName, setFullName] = useState(
    draft?.fullName || user?.displayName || (student.fullName !== 'Shinobi Student' ? student.fullName : '')
  );
  const [username, setUsername] = useState(
    draft?.username || (student.username && student.username !== 'shinobi' ? student.username : '')
  );
  const [usernameLocked, setUsernameLocked] = useState(false);
  const [usernameCheck, setUsernameCheck] = useState<{
    state: 'idle' | 'checking' | 'available' | 'taken' | 'invalid' | 'error';
    message?: string;
  }>({ state: 'idle' });
  const [schoolName, setSchoolName] = useState(student.schoolName ?? '');
  const [country, setCountry] = useState(student.country ?? '');
  const [photoURL, setPhotoURL] = useState<string | null>(student.photoURL ?? null);
  const [pickedPhoto, setPickedPhoto] = useState<PickedProfileImage | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [customSubject, setCustomSubject] = useState('');
  const [customGoal, setCustomGoal] = useState('');

  const [educationLevel, setEducationLevel] = useState(existingOnboarding?.educationLevel ?? '');
  const [educationBoard, setEducationBoard] = useState(existingOnboarding?.educationBoard ?? '');
  const [subjects, setSubjects] = useState<string[]>(existingOnboarding?.subjects ?? []);
  const [learningGoals, setLearningGoals] = useState<string[]>(existingOnboarding?.learningGoals ?? []);
  const [examInterests, setExamInterests] = useState<string[]>(existingOnboarding?.examInterests ?? []);
  const [preferredLanguage, setPreferredLanguage] = useState(
    existingOnboarding?.preferredLanguage ?? ''
  );
  const [learningStyles, setLearningStyles] = useState<string[]>(
    existingOnboarding?.learningStyles ?? []
  );
  const [studyReminder, setStudyReminder] = useState(
    existingOnboarding?.studyReminder ?? ''
  );

  const accentPreset = useVisualPreferencesStore((s) => s.accentPreset);
  const setAccentPreset = useVisualPreferencesStore((s) => s.setAccentPreset);
  const backgroundAnimations = useVisualPreferencesStore((s) => s.backgroundAnimations);
  const setBackgroundAnimations = useVisualPreferencesStore((s) => s.setBackgroundAnimations);
  const particlesEnabled = useVisualPreferencesStore((s) => s.particlesEnabled);
  const setParticlesEnabled = useVisualPreferencesStore((s) => s.setParticlesEnabled);
  const reducedMotionOverride = useVisualPreferencesStore((s) => s.reducedMotionOverride);
  const setReducedMotionOverride = useVisualPreferencesStore((s) => s.setReducedMotionOverride);

  const [validationError, setValidationError] = useState('');
  const [errorTitle, setErrorTitle] = useState('Selection Required');
  const [saving, setSaving] = useState(false);

  const touched = React.useRef(false);
  useEffect(() => {
    const uid = user?.uid;
    if (!uid || isEditMode || draft || usernameLocked) return;
    let active = true;
    void loadPersistedSession(uid).then(saved => {
      if (!active || touched.current || saved?.uid !== uid || saved.onboardingCompleted) return;
      if (saved.fullName) setFullName(saved.fullName);
      if (saved.username) setUsername(saved.username);
    });
    return () => { active = false; };
  }, [user?.uid, isEditMode, draft, usernameLocked]);

  // Resume incomplete profile if already partially saved
  useEffect(() => {
    let mounted = true;
    void fetchStudentProfile()
      .then((res) => {
        if (!mounted || !res.studentProfile) return;
        const sp = res.studentProfile;
        if (!draft && sp.fullName && sp.fullName !== 'Shinobi Student') setFullName(sp.fullName);
        if (sp.normalizedUsername || sp.username) {
          setUsername(sp.normalizedUsername || sp.username || '');
          setUsernameLocked(true);
        }
        if (sp.classGrade) setEducationLevel(sp.classGrade);
        if (sp.schoolName) setSchoolName(sp.schoolName);
        if (sp.educationBoard) setEducationBoard(sp.educationBoard);
        if (sp.country) setCountry(sp.country);
        if (sp.preferredLanguage) setPreferredLanguage(sp.preferredLanguage);
        if (sp.favouriteSubjects?.length) setSubjects(sp.favouriteSubjects);
        if (sp.learningGoals?.length) setLearningGoals(sp.learningGoals);
        if (sp.photoURL) setPhotoURL(sp.photoURL);
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [draft]);

  useEffect(() => {
    if (usernameLocked) return;
    const trimmed = username.trim();
    const local = trimmed ? validateUsernameFormat(trimmed) : null;
    if (!trimmed || !local || !local.valid) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setUsernameCheck({ state: 'checking', message: 'Checking availability...' });
      try {
        const res = await checkUsernameAvailability(trimmed);
        if (cancelled) return;
        setUsernameCheck(
          res.available
            ? { state: 'available', message: `@${res.normalizedUsername} is available` }
            : { state: 'taken', message: res.message || 'This username is already taken.' }
        );
      } catch (err) {
        if (cancelled) return;
        setUsernameCheck({
          state: 'error',
          message: err instanceof Error ? err.message : 'Unable to check username.',
        });
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username, usernameLocked]);

  const handleUsernameInput = (val: string) => {
    touched.current = true;
    setUsername(val);
    const trimmed = val.trim();
    if (!trimmed) {
      setUsernameCheck({ state: 'idle' });
      return;
    }
    const local = validateUsernameFormat(trimmed);
    if (!local.valid) {
      setUsernameCheck({ state: 'invalid', message: local.reason });
    } else {
      setUsernameCheck({ state: 'checking', message: 'Checking availability...' });
    }
  };

  const handlePickPhoto = async () => {
    setValidationError('');
    try {
      const picked = await pickProfileImage();
      if (picked) {
        setPickedPhoto(picked);
        setPhotoURL(picked.uri);
      }
    } catch (err) {
      setErrorTitle('Profile Save Failed');
      setValidationError(err instanceof Error ? err.message : 'Unable to select photo.');
    }
  };

  const studentName = fullName.trim() || student.fullName;
  const availableSubjects = getSubjectsForLevel(educationLevel || 'Grade 10');

  const handleSelectLevel = (level: string) => {
    setEducationLevel(level);
    const validForLevel = getSubjectsForLevel(level);
    setSubjects((prev) => prev.filter((sub) => validForLevel.includes(sub)));
    setValidationError('');
  };

  const handleToggleExam = (exam: string) => {
    setValidationError('');
    if (exam === 'Not interested yet') {
      setExamInterests(['Not interested yet']);
      return;
    }
    setExamInterests((prev) => {
      const withoutNone = prev.filter((item) => item !== 'Not interested yet');
      return toggleMultiValue(withoutNone, exam);
    });
  };

  const validateCurrentStep = (): boolean => {
    setErrorTitle('Selection Required');
    if (step === 1) {
      if (fullName.trim().length < 2) {
        setValidationError('Please enter your full name (at least 2 characters).');
        return false;
      }
      if (!usernameLocked) {
        const uCheck = validateUsernameFormat(username);
        if (!uCheck.valid) {
          setValidationError(uCheck.reason || 'Please enter a valid unique username.');
          return false;
        }
        if (usernameCheck.state === 'taken') {
          setValidationError(usernameCheck.message || 'This username is already taken.');
          return false;
        }
      }
    }
    if (step === 2 && !educationLevel) {
      setValidationError('Please select your grade or learning category.');
      return false;
    }
    if (step === 3 && !educationBoard) {
      setValidationError('Please select your education board.');
      return false;
    }
    if (step === 4 && subjects.length === 0) {
      setValidationError('Select at least one subject to personalize your training.');
      return false;
    }
    if (step === 5 && learningGoals.length === 0) {
      setValidationError('Select at least one learning goal.');
      return false;
    }
    if (step === 6 && examInterests.length === 0) {
      setValidationError('Select at least one exam interest or "Not interested yet".');
      return false;
    }
    if (step === 7 && (!preferredLanguage || learningStyles.length === 0 || !studyReminder)) {
      setValidationError(
        'Select your preferred language, at least one learning style, and a study reminder.'
      );
      return false;
    }
    setValidationError('');
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    setStep((prev) => Math.min(TOTAL_STEPS, prev + 1));
  };

  const handleBack = () => {
    setValidationError('');
    if (step === 2 && isEditMode) {
      router.back();
      return;
    }
    setStep((prev) => Math.max(1, prev - 1));
  };

  const handleCompleteOnboarding = async () => {
    setValidationError('');
    setSaving(true);
    try {
      let finalPhotoUrl = photoURL;
      if (pickedPhoto) {
        setUploadProgress(0);
        finalPhotoUrl = await uploadProfilePhotoToFirebaseStorage({
          uid: user?.uid,
          uri: pickedPhoto.uri,
          mimeType: pickedPhoto.mimeType,
          onProgress: (pct) => setUploadProgress(pct),
        });
        setUploadProgress(null);
      }

      const result = await completeStudentOnboardingApi({
        fullName: fullName.trim() || student.fullName || 'Shinobi Student',
        displayName: ((!isEditMode && user?.displayName) || fullName.trim() || student.fullName || 'Shinobi Student').slice(0, 80),
        classGrade: educationLevel || 'Grade 10',
        preferredLanguage: preferredLanguage || 'English',
        username: !usernameLocked && username.trim() ? username.trim() : undefined,
        schoolName: schoolName.trim() || undefined,
        educationBoard: educationBoard || undefined,
        country: country.trim() || undefined,
        favouriteSubjects: subjects,
        learningGoals,
        photoURL: finalPhotoUrl,
      });

      clearSignupDraft(result.studentProfile.uid);
      try {
        await Promise.race([
          saveOnboarding({
            educationLevel,
            educationBoard,
            subjects,
            learningGoals,
            examInterests,
            preferredLanguage,
            learningStyles,
            studyReminder,
          }),
          new Promise<void>((resolve) => setTimeout(resolve, 3500)),
        ]);
      } catch {
        // Profile is confirmed. Additional preferences are best effort.
      }

      useAppStore.setState((state) => ({
        onboardingCompleted: true,
        student: {
          ...state.student,
          fullName: result.studentProfile.fullName,
          displayName: result.studentProfile.displayName,
          username: result.studentProfile.normalizedUsername || result.studentProfile.username || state.student.username,
          photoURL: result.studentProfile.photoURL,
          classGrade: result.studentProfile.classGrade,
          schoolName: result.studentProfile.schoolName,
          educationBoard: result.studentProfile.educationBoard,
          country: result.studentProfile.country,
          preferredLanguage: result.studentProfile.preferredLanguage,
          favouriteSubjects: result.studentProfile.favouriteSubjects,
          learningGoals: result.studentProfile.learningGoals,
        },
      }));

      router.replace(isEditMode ? '/dashboard/profile' : '/welcome');
    } catch (error) {
      setUploadProgress(null);
      setErrorTitle(
        error instanceof TypeError ? 'Unable to Reach the Academy Server' : 'Profile Save Failed'
      );
      setValidationError(
        error instanceof Error
          ? error.message
          : 'Unable to save your onboarding profile. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const progressPercent = (step / TOTAL_STEPS) * 100;

  return (
    <ScreenContainer padded={false}>
      <KamuiCinematicBackground atmosphere="study" />
      <KamuiLoginBackdrop />

      {/* Top Progress Header */}
      <View style={styles.topBar}>
        <View style={styles.topBarRow}>
          {step > 1 || isEditMode ? (
            <IconButton
              icon="chevron-back"
              variant="glass"
              accessibilityLabel="Previous step"
              onPress={handleBack}
            />
          ) : (
            <View style={styles.placeholderBtn} />
          )}

          <View style={styles.stepMeta}>
            <Text style={styles.stepCounter}>
              STEP {step} OF {TOTAL_STEPS}
            </Text>
            <Text style={styles.stepBrand}>SHINOBI AWAKENING</Text>
          </View>

          <View style={styles.placeholderBtn} />
        </View>

        <ProgressBar progress={progressPercent} showPercentage={false} accent="dimensional" height={6} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View key={step} entering={FadeInRight.duration(260)} style={styles.responsiveColumn}>
          {validationError ? (
            <ErrorMessage title={errorTitle} message={validationError} />
          ) : null}

          {/* SCREEN 1 – PERSONAL DETAILS & PROFILE PHOTO */}
          {step === 1 ? (
            <GlowingCard variant="dimensional" style={styles.welcomeCard}>
              <View style={styles.welcomeCenter}>
                <CharacterAvatar
                  size={108}
                  source={photoURL ? { uri: photoURL } : undefined}
                />
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <SecondaryButton
                    title={photoURL ? 'Change Photo' : 'Upload Photo'}
                    icon={<Ionicons name="camera-outline" size={16} color={THEME.colors.purpleGlow} />}
                    onPress={() => void handlePickPhoto()}
                  />
                  {photoURL ? (
                    <SecondaryButton
                      title="Remove"
                      onPress={() => {
                        setPickedPhoto(null);
                        setPhotoURL(null);
                      }}
                    />
                  ) : null}
                </View>
                {uploadProgress !== null ? (
                  <Text style={{ color: THEME.colors.purpleGlow, fontSize: 12 }}>
                    Uploading photo... {uploadProgress}%
                  </Text>
                ) : null}
                <RankBadge rank="Academy Student" variant="orange" />
                <Text style={styles.welcomeHeading}>
                  Welcome to OBITO AI, {studentName}
                </Text>
                <Text style={styles.welcomeSub}>SECTION A: PERSONAL DETAILS</Text>
              </View>

              <View style={{ gap: 10, marginTop: 12 }}>
                <Text style={styles.summaryLabel}>FULL NAME *</Text>
                <TextInput
                  value={fullName}
                  maxLength={120}
                  onChangeText={value => { touched.current = true; setFullName(value); }}
                  placeholder="Enter your full name"
                  placeholderTextColor={THEME.colors.textMuted}
                  style={{
                    backgroundColor: THEME.colors.surfaceElevated,
                    borderColor: THEME.colors.purpleBorder,
                    borderWidth: 1,
                    borderRadius: THEME.radius.md,
                    color: THEME.colors.textPrimary,
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                  }}
                />

                <Text style={styles.summaryLabel}>UNIQUE USERNAME *</Text>
                <TextInput
                  value={username}
                  onChangeText={handleUsernameInput}
                  editable={!usernameLocked}
                  placeholder="3-20 letters, numbers, underscores"
                  placeholderTextColor={THEME.colors.textMuted}
                  autoCapitalize="none"
                  style={{
                    backgroundColor: THEME.colors.surfaceElevated,
                    borderColor: THEME.colors.purpleBorder,
                    borderWidth: 1,
                    borderRadius: THEME.radius.md,
                    color: usernameLocked ? THEME.colors.textMuted : THEME.colors.textPrimary,
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                  }}
                />
                {!usernameLocked && usernameCheck.state !== 'idle' && usernameCheck.message ? (
                  <Text
                    style={{
                      color:
                        usernameCheck.state === 'available'
                          ? THEME.colors.success
                          : usernameCheck.state === 'checking'
                          ? THEME.colors.silverMuted
                          : THEME.colors.error,
                      fontSize: 12,
                    }}
                  >
                    {usernameCheck.message}
                  </Text>
                ) : null}

                <Text style={styles.summaryLabel}>SCHOOL NAME (OPTIONAL)</Text>
                <TextInput
                  value={schoolName}
                  onChangeText={setSchoolName}
                  placeholder="e.g. Shinobi Public School"
                  placeholderTextColor={THEME.colors.textMuted}
                  style={{
                    backgroundColor: THEME.colors.surfaceElevated,
                    borderColor: THEME.colors.border,
                    borderWidth: 1,
                    borderRadius: THEME.radius.md,
                    color: THEME.colors.textPrimary,
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                  }}
                />

                <Text style={styles.summaryLabel}>COUNTRY (OPTIONAL)</Text>
                <TextInput
                  value={country}
                  onChangeText={setCountry}
                  placeholder="e.g. India"
                  placeholderTextColor={THEME.colors.textMuted}
                  style={{
                    backgroundColor: THEME.colors.surfaceElevated,
                    borderColor: THEME.colors.border,
                    borderWidth: 1,
                    borderRadius: THEME.radius.md,
                    color: THEME.colors.textPrimary,
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                  }}
                />
              </View>
            </GlowingCard>
          ) : null}

          {/* SCREEN 2 – EDUCATION LEVEL */}
          {step === 2 ? (
            <GlassCard style={styles.stepCard}>
              <Text style={styles.stepTitle}>Select Your Education Level</Text>
              <Text style={styles.stepSubtitle}>
                Choose your current grade or learning category.
              </Text>
              <View style={styles.chipGrid}>
                {EDUCATION_LEVELS.map((level) => {
                  const selected = educationLevel === level;
                  return (
                    <Pressable
                      key={level}
                      onPress={() => handleSelectLevel(level)}
                      style={[styles.optionChip, selected && styles.optionChipActive]}
                    >
                      <Text style={[styles.optionText, selected && styles.optionTextActive]}>
                        {level}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </GlassCard>
          ) : null}

          {/* SCREEN 3 – EDUCATION BOARD */}
          {step === 3 ? (
            <GlassCard style={styles.stepCard}>
              <Text style={styles.stepTitle}>Education Board</Text>
              <Text style={styles.stepSubtitle}>
                We align curriculum scrolls and exam prep to your board.
              </Text>
              <View style={styles.optionStack}>
                {EDUCATION_BOARDS.map((board) => {
                  const selected = educationBoard === board;
                  return (
                    <Pressable
                      key={board}
                      onPress={() => {
                        setEducationBoard(board);
                        setValidationError('');
                      }}
                      style={[styles.optionRowCard, selected && styles.optionRowActive]}
                    >
                      <Text style={[styles.optionRowText, selected && styles.optionTextActive]}>
                        {board}
                      </Text>
                      <Ionicons
                        name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                        size={20}
                        color={selected ? THEME.colors.crimsonGlow : THEME.colors.silverMuted}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </GlassCard>
          ) : null}

          {/* SCREEN 4 – SUBJECTS */}
          {step === 4 ? (
            <GlassCard style={styles.stepCard}>
              <Text style={styles.stepTitle}>Select Your Subjects</Text>
              <Text style={styles.stepSubtitle}>
                Adapted for {educationLevel || 'your level'}. Choose all that apply.
              </Text>
              <View style={styles.chipGrid}>
                {availableSubjects.map((subject) => {
                  const selected = subjects.includes(subject);
                  return (
                    <Pressable
                      key={subject}
                      onPress={() => {
                        setSubjects((prev) => toggleMultiValue(prev, subject));
                        setValidationError('');
                      }}
                      style={[styles.optionChip, selected && styles.optionChipActive]}
                    >
                      <Text style={[styles.optionText, selected && styles.optionTextActive]}>
                        {subject}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <TextInput
                  value={customSubject}
                  onChangeText={setCustomSubject}
                  placeholder="Add custom subject..."
                  placeholderTextColor={THEME.colors.textMuted}
                  style={{
                    flex: 1,
                    backgroundColor: THEME.colors.surfaceElevated,
                    borderColor: THEME.colors.border,
                    borderWidth: 1,
                    borderRadius: THEME.radius.md,
                    color: THEME.colors.textPrimary,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                  }}
                />
                <SecondaryButton
                  title="Add"
                  onPress={() => {
                    const s = customSubject.trim();
                    if (s && !subjects.includes(s)) {
                      setSubjects((prev) => [...prev, s]);
                      setCustomSubject('');
                    }
                  }}
                />
              </View>
            </GlassCard>
          ) : null}

          {/* SCREEN 5 – LEARNING GOALS */}
          {step === 5 ? (
            <GlassCard style={styles.stepCard}>
              <Text style={styles.stepTitle}>Your Learning Goals</Text>
              <Text style={styles.stepSubtitle}>
                Select the outcomes you want to achieve in the Academy.
              </Text>
              <View style={styles.optionStack}>
                {LEARNING_GOALS.map((goal) => {
                  const selected = learningGoals.includes(goal);
                  return (
                    <Pressable
                      key={goal}
                      onPress={() => {
                        setLearningGoals((prev) => toggleMultiValue(prev, goal));
                        setValidationError('');
                      }}
                      style={[styles.optionRowCard, selected && styles.optionRowActive]}
                    >
                      <Text style={[styles.optionRowText, selected && styles.optionTextActive]}>
                        {goal}
                      </Text>
                      <Ionicons
                        name={selected ? 'checkbox' : 'square-outline'}
                        size={20}
                        color={selected ? THEME.colors.crimsonGlow : THEME.colors.silverMuted}
                      />
                    </Pressable>
                  );
                })}
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <TextInput
                  value={customGoal}
                  onChangeText={setCustomGoal}
                  placeholder="Add custom learning goal..."
                  placeholderTextColor={THEME.colors.textMuted}
                  style={{
                    flex: 1,
                    backgroundColor: THEME.colors.surfaceElevated,
                    borderColor: THEME.colors.border,
                    borderWidth: 1,
                    borderRadius: THEME.radius.md,
                    color: THEME.colors.textPrimary,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                  }}
                />
                <SecondaryButton
                  title="Add"
                  onPress={() => {
                    const g = customGoal.trim();
                    if (g && !learningGoals.includes(g)) {
                      setLearningGoals((prev) => [...prev, g]);
                      setCustomGoal('');
                    }
                  }}
                />
              </View>
            </GlassCard>
          ) : null}

          {/* SCREEN 6 – ENTRANCE EXAM INTERESTS */}
          {step === 6 ? (
            <GlassCard style={styles.stepCard}>
              <Text style={styles.stepTitle}>Entrance Exam Interests</Text>
              <Text style={styles.stepSubtitle}>
                Select any competitive exams you are preparing for.
              </Text>
              <View style={styles.chipGrid}>
                {EXAM_INTERESTS.map((exam) => {
                  const selected = examInterests.includes(exam);
                  return (
                    <Pressable
                      key={exam}
                      onPress={() => handleToggleExam(exam)}
                      style={[styles.optionChip, selected && styles.optionChipActive]}
                    >
                      <Text style={[styles.optionText, selected && styles.optionTextActive]}>
                        {exam}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </GlassCard>
          ) : null}

          {/* SCREEN 7 – LEARNING PREFERENCES */}
          {step === 7 ? (
            <GlassCard style={styles.stepCard}>
              <Text style={styles.stepTitle}>Learning Preferences</Text>
              <Text style={styles.stepSubtitle}>
                Customize language, teaching style, and daily study reminders.
              </Text>

              <Text style={styles.groupLabel}>Preferred Language</Text>
              <View style={styles.chipGrid}>
                {PREFERRED_LANGUAGES.map((lang) => {
                  const selected = preferredLanguage === lang;
                  return (
                    <Pressable
                      key={lang}
                      onPress={() => {
                        setPreferredLanguage(lang);
                        setValidationError('');
                      }}
                      style={[styles.optionChip, selected && styles.optionChipActive]}
                    >
                      <Text style={[styles.optionText, selected && styles.optionTextActive]}>
                        {lang}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.groupLabel}>How You Learn Best</Text>
              <View style={styles.optionStack}>
                {LEARNING_STYLES.map((styleName) => {
                  const selected = learningStyles.includes(styleName);
                  return (
                    <Pressable
                      key={styleName}
                      onPress={() => {
                        setLearningStyles((prev) => toggleMultiValue(prev, styleName));
                        setValidationError('');
                      }}
                      style={[styles.optionRowCard, selected && styles.optionRowActive]}
                    >
                      <Text style={[styles.optionRowText, selected && styles.optionTextActive]}>
                        {styleName}
                      </Text>
                      <Ionicons
                        name={selected ? 'checkbox' : 'square-outline'}
                        size={20}
                        color={selected ? THEME.colors.purpleGlow : THEME.colors.silverMuted}
                      />
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.groupLabel}>Study Reminder</Text>
              <View style={styles.chipGrid}>
                {STUDY_REMINDERS.map((reminder) => {
                  const selected = studyReminder === reminder;
                  return (
                    <Pressable
                      key={reminder}
                      onPress={() => setStudyReminder(reminder)}
                      style={[styles.optionChip, selected && styles.optionChipPurple]}
                    >
                      <Text style={[styles.optionText, selected && styles.optionTextActive]}>
                        {reminder}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </GlassCard>
          ) : null}

          {/* SCREEN 8 – FINAL SUMMARY */}
          {step === 8 ? (
            <GlowingCard variant="dimensional" style={styles.summaryCard}>
              <View style={styles.summaryHeader}>
                <CharacterAvatar size={72} />
                <View style={styles.summaryIdentity}>
                  <Text style={styles.summaryName}>{studentName}</Text>
                  <RankBadge rank="Academy Student" variant="orange" />
                </View>
              </View>

              <View style={styles.summaryRows}>
                <SummaryItem label="Grade / Level" value={educationLevel} />
                <SummaryItem label="Education Board" value={educationBoard} />
                <SummaryItem label="Subjects" value={subjects.join(', ')} />
                <SummaryItem label="Learning Goals" value={learningGoals.join(' • ')} />
                <SummaryItem label="Exam Interests" value={examInterests.join(', ')} />
                <SummaryItem label="Preferred Language" value={preferredLanguage} />
                <SummaryItem label="Study Reminder" value={studyReminder} />
                <SummaryItem label="Academy Theme" value={ACCENT_PRESETS[accentPreset].label} />
              </View>

              <Text style={[styles.groupLabel, { marginTop: 14 }]}>Make the Academy Yours</Text>
              <Text style={styles.stepSubtitle}>
                Choose your visual accent theme and motion comfort. Changes apply instantly.
              </Text>
              <View style={styles.chipGrid}>
                {(Object.keys(ACCENT_PRESETS) as AccentPresetKey[]).map((key) => {
                  const preset = ACCENT_PRESETS[key];
                  const selected = accentPreset === key;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => setAccentPreset(key)}
                      accessibilityRole="button"
                      accessibilityLabel={`Select ${preset.label} theme`}
                      style={[
                        styles.optionChip,
                        {
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 8,
                          borderColor: selected ? preset.primary : KAMUI_NIGHTFALL.colors.glassStroke,
                          backgroundColor: selected ? preset.muted : KAMUI_NIGHTFALL.colors.glassFill,
                        },
                      ]}
                    >
                      <View
                        style={{
                          width: 12,
                          height: 12,
                          borderRadius: 6,
                          backgroundColor: preset.primary,
                        }}
                      />
                      <Text style={[styles.optionText, selected && styles.optionTextActive]}>
                        {preset.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                {[
                  {
                    label: 'Background Motion',
                    active: backgroundAnimations,
                    toggle: () => setBackgroundAnimations(!backgroundAnimations),
                  },
                  {
                    label: 'Ember Particles',
                    active: particlesEnabled,
                    toggle: () => setParticlesEnabled(!particlesEnabled),
                  },
                  {
                    label: 'Reduced Motion',
                    active: reducedMotionOverride,
                    toggle: () => setReducedMotionOverride(!reducedMotionOverride),
                  },
                ].map((pref) => (
                  <Pressable
                    key={pref.label}
                    onPress={pref.toggle}
                    accessibilityRole="switch"
                    accessibilityState={{ checked: pref.active }}
                    style={[
                      styles.optionChip,
                      pref.active ? styles.optionChipPurple : null,
                    ]}
                  >
                    <Text style={[styles.optionText, pref.active && styles.optionTextActive]}>
                      {pref.label}: {pref.active ? 'ON' : 'OFF'}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </GlowingCard>
          ) : null}
        </Animated.View>
      </ScrollView>

      {/* Bottom Action Dock */}
      <View style={styles.bottomDock}>
        <View style={styles.dockInner}>
          {step === 1 ? (
            <PrimaryButton
              title="Start Your Journey"
              rightIcon={<Ionicons name="arrow-forward" size={18} color={THEME.colors.textPrimary} />}
              onPress={handleNext}
            />
          ) : step < TOTAL_STEPS ? (
            <View style={styles.dockRow}>
              <SecondaryButton title="Back" onPress={handleBack} style={styles.backBtn} />
              <PrimaryButton
                title="Continue"
                rightIcon={<Ionicons name="arrow-forward" size={18} color={THEME.colors.textPrimary} />}
                onPress={handleNext}
                style={styles.nextBtn}
              />
            </View>
          ) : (
            <View style={styles.dockRow}>
              <SecondaryButton title="Edit" onPress={handleBack} style={styles.backBtn} />
              <PrimaryButton
                title={isEditMode ? 'Save Preferences' : 'Enter My Academy'}
                loading={saving}
                rightIcon={<Ionicons name="arrow-forward" size={18} color={THEME.colors.textPrimary} />}
                onPress={handleCompleteOnboarding}
                style={styles.nextBtn}
              />
            </View>
          )}
        </View>
      </View>
    </ScreenContainer>
  );
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryItem}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    paddingHorizontal: THEME.spacing.md,
    paddingTop: THEME.spacing.sm,
    paddingBottom: THEME.spacing.sm,
    gap: THEME.spacing.sm,
    backgroundColor: 'rgba(8, 7, 13, 0.85)',
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.holographicBorder,
  },
  topBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  placeholderBtn: {
    width: 44,
    height: 44,
  },
  stepMeta: {
    alignItems: 'center',
  },
  stepCounter: {
    color: THEME.colors.crimsonGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 12,
    letterSpacing: 1.4,
  },
  stepBrand: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 14,
    letterSpacing: 1.2,
  },
  scrollContent: {
    flexGrow: 1,
    padding: THEME.spacing.lg,
    paddingBottom: THEME.spacing.xxl,
  },
  responsiveColumn: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    gap: THEME.spacing.md,
  },
  welcomeCard: {
    paddingVertical: THEME.spacing.md,
  },
  welcomeCenter: {
    alignItems: 'center',
    gap: THEME.spacing.sm,
  },
  welcomeHeading: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 22,
    textAlign: 'center',
    marginTop: 6,
  },
  welcomeSub: {
    color: THEME.colors.orangeGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 13,
    letterSpacing: 2.8,
    textAlign: 'center',
  },
  welcomeBody: {
    color: THEME.colors.silver,
    fontFamily: THEME.fonts.body,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 4,
  },
  stepCard: {
    gap: THEME.spacing.md,
  },
  stepTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 20,
  },
  stepSubtitle: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  groupLabel: {
    color: THEME.colors.orangeGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 13,
    letterSpacing: 0.8,
    marginTop: 4,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: THEME.spacing.sm,
  },
  optionChip: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: THEME.radius.full,
    backgroundColor: 'rgba(8, 7, 13, 0.72)',
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
  },
  optionChipActive: {
    backgroundColor: THEME.colors.crimsonMuted,
    borderColor: THEME.colors.crimsonGlow,
  },
  optionChipPurple: {
    backgroundColor: THEME.colors.purpleMuted,
    borderColor: THEME.colors.purpleGlow,
  },
  optionText: {
    color: THEME.colors.silver,
    fontFamily: THEME.fonts.bodyMedium,
    fontSize: 13,
  },
  optionTextActive: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.bodyBold,
  },
  optionStack: {
    gap: THEME.spacing.sm,
  },
  optionRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: THEME.spacing.sm,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: THEME.radius.md,
    backgroundColor: 'rgba(8, 7, 13, 0.72)',
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
  },
  optionRowActive: {
    backgroundColor: THEME.colors.crimsonMuted,
    borderColor: THEME.colors.crimsonGlow,
  },
  optionRowText: {
    flex: 1,
    color: THEME.colors.silver,
    fontFamily: THEME.fonts.bodyMedium,
    fontSize: 14,
  },
  summaryCard: {
    gap: THEME.spacing.md,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.md,
    marginBottom: THEME.spacing.sm,
  },
  summaryIdentity: {
    flex: 1,
    gap: 6,
  },
  summaryName: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 20,
  },
  summaryRows: {
    gap: THEME.spacing.sm,
  },
  summaryItem: {
    backgroundColor: 'rgba(8, 7, 13, 0.68)',
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    padding: 12,
    gap: 2,
  },
  summaryLabel: {
    color: THEME.colors.purpleGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
    letterSpacing: 1,
  },
  summaryValue: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.bodyMedium,
    fontSize: 13,
    lineHeight: 19,
  },
  bottomDock: {
    paddingHorizontal: THEME.spacing.lg,
    paddingVertical: THEME.spacing.md,
    backgroundColor: 'rgba(8, 7, 13, 0.92)',
    borderTopWidth: 1,
    borderTopColor: THEME.colors.holographicBorder,
  },
  dockInner: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  dockRow: {
    flexDirection: 'row',
    gap: THEME.spacing.sm,
  },
  backBtn: {
    flex: 1,
  },
  nextBtn: {
    flex: 2,
  },
});
