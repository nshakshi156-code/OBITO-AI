import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { KamuiCinematicBackground } from '@/components/animations/KamuiCinematicBackground';
import { LiveLoginScene } from '@/components/animations/LiveLoginScene';
import { ObitoAnimatedLogo } from '@/components/animations/ObitoAnimatedLogo';
import { GlowingCard } from '@/components/cards';
import {
  CustomHeader,
  ErrorMessage,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '@/components/common';
import { FONT_FAMILIES, THEME } from '@/constants/theme';
import { registerWithEmail } from '@/services/firebase/firebaseAuth';
import { signInWithGoogle, supportsGoogleSignIn } from '@/services/firebase/googlePlatform';
import { validateUsernameFormat } from '@/services/firebase/identityContracts';
import { checkUsernameAvailability } from '@/services/firebase/usernameService';

export default function RegisterScreen() {
  const router = useRouter();

  const [fullName, setFullName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameCheck, setUsernameCheck] = useState<{
    state: 'idle' | 'checking' | 'available' | 'taken' | 'invalid' | 'error';
    message?: string;
  }>({ state: 'idle' });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = username.trim();
    const local = trimmed ? validateUsernameFormat(trimmed) : null;
    if (!trimmed || !local || !local.valid) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setUsernameCheck({ state: 'checking', message: 'Checking availability...' });
      try {
        const res = await checkUsernameAvailability(trimmed);
        if (cancelled) return;
        if (!res.valid) {
          setUsernameCheck({ state: 'invalid', message: res.message || 'Invalid username.' });
        } else if (res.available) {
          setUsernameCheck({ state: 'available', message: `@${res.normalizedUsername} is available` });
        } else {
          setUsernameCheck({
            state: 'taken',
            message: res.message || 'This username is already taken.',
          });
        }
      } catch (err) {
        if (cancelled) return;
        setUsernameCheck({
          state: 'error',
          message: err instanceof Error ? err.message : 'Unable to verify username right now.',
        });
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username]);

  const handleUsernameChange = (value: string) => {
    setUsername(value);
    const trimmed = value.trim();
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

  const handleRegister = async () => {
    if (loading) return;
    if (usernameCheck.state === 'taken' || usernameCheck.state === 'invalid') {
      setErrorText(usernameCheck.message || 'Please choose a valid, available username.');
      return;
    }
    setErrorText(null);
    setLoading(true);
    try {
      await registerWithEmail({
        fullName,
        displayName,
        username,
        email,
        password,
        confirmPassword,
        acceptedTerms,
      });
      router.replace('/auth/verify-email');
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    if (loading) return;
    setErrorText(null);
    setLoading(true);
    try {
      const outcome = await signInWithGoogle();
      if (outcome.status === 'signed_in' && outcome.nextRoute) {
        router.replace(outcome.nextRoute);
        return;
      }
      if (outcome.message) {
        setErrorText(outcome.message);
      }
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Google Sign-Up failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer padded={false}>
      <KamuiCinematicBackground atmosphere="login" />
      <LiveLoginScene />
      <CustomHeader
        title="CREATE SHINOBI ACCOUNT"
        subtitle="Begin Your Academy Journey"
        showBackButton
        onBackPress={() => router.back()}
      />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', marginBottom: 16 }}>
          <ObitoAnimatedLogo size={88} />
        </View>
        <GlowingCard style={styles.card}>
          <Text style={styles.title}>Begin your journey</Text>
          <Text style={styles.subtitle}>
            Create your academy account. Passwords are handled securely by Firebase Authentication and never stored in Firestore.
          </Text>

          {errorText ? <ErrorMessage message={errorText} onRetry={() => setErrorText(null)} /> : null}

          <Text style={styles.label}>Full Name</Text>
          <TextInput
            value={fullName}
            onChangeText={setFullName}
            placeholder="e.g. Obito Uchiha"
            placeholderTextColor={THEME.colors.textMuted}
            style={styles.input}
          />

          <Text style={styles.label}>Display Name (optional)</Text>
          <TextInput
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="e.g. Crimson Ninja"
            placeholderTextColor={THEME.colors.textMuted}
            style={styles.input}
          />

          <Text style={styles.label}>Unique Username</Text>
          <TextInput
            value={username}
            onChangeText={handleUsernameChange}
            placeholder="e.g. shinobi_student01"
            placeholderTextColor={THEME.colors.textMuted}
            autoCapitalize="none"
            style={styles.input}
          />
          {usernameCheck.state !== 'idle' && usernameCheck.message ? (
            <Text
              style={{
                color:
                  usernameCheck.state === 'available'
                    ? THEME.colors.success
                    : usernameCheck.state === 'checking'
                    ? THEME.colors.textSecondary
                    : THEME.colors.error,
                fontFamily: FONT_FAMILIES.body,
                fontSize: THEME.fontSizes.xs,
                marginTop: -6,
              }}
            >
              {usernameCheck.message}
            </Text>
          ) : null}

          <Text style={styles.label}>Email Address</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="Enter your email address"
            placeholderTextColor={THEME.colors.textMuted}
            autoCapitalize="none"
            keyboardType="email-address"
            style={styles.input}
          />

          <Text style={styles.label}>Password (8+ chars, letter & number)</Text>
          <View style={styles.passwordWrap}>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Create a strong password"
              placeholderTextColor={THEME.colors.textMuted}
              secureTextEntry={!showPassword}
              style={styles.passwordInput}
            />
            <Pressable onPress={() => setShowPassword((v) => !v)} style={styles.eyeBtn}>
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color={THEME.colors.textSecondary}
              />
            </Pressable>
          </View>

          <Text style={styles.label}>Confirm Password</Text>
          {password.length > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              {[0, 1, 2].map((seg) => {
                const score =
                  (password.length >= 8 ? 1 : 0) +
                  (/[A-Za-z]/.test(password) && /\d/.test(password) ? 1 : 0) +
                  (/[^A-Za-z0-9]/.test(password) || password.length >= 12 ? 1 : 0);
                const active = seg < score;
                const color = score === 1 ? '#FF6577' : score === 2 ? '#FBBF24' : '#34D399';
                return (
                  <View
                    key={seg}
                    style={{
                      flex: 1,
                      height: 4,
                      borderRadius: 2,
                      backgroundColor: active ? color : 'rgba(248,248,252,0.12)',
                    }}
                  />
                );
              })}
              <Text style={{ fontFamily: FONT_FAMILIES.bodyMedium, fontSize: 11, color: THEME.colors.textSecondary }}>
                {password.length < 8
                  ? 'Weak'
                  : /[A-Za-z]/.test(password) && /\d/.test(password) && (/[^A-Za-z0-9]/.test(password) || password.length >= 12)
                    ? 'Strong'
                    : 'Fair'}
              </Text>
            </View>
          ) : null}
          <TextInput
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Re-enter password"
            placeholderTextColor={THEME.colors.textMuted}
            secureTextEntry={!showPassword}
            style={styles.input}
          />

          <Pressable
            onPress={() => setAcceptedTerms((v) => !v)}
            style={styles.termsRow}
          >
            <Ionicons
              name={acceptedTerms ? 'checkbox' : 'square-outline'}
              size={20}
              color={acceptedTerms ? THEME.colors.crimsonGlow : THEME.colors.textMuted}
            />
            <Text style={styles.termsText}>
              I acknowledge the OBITO AI Terms of Service and Privacy Policy.
            </Text>
          </Pressable>

          <PrimaryButton
            title={loading ? 'Creating Account...' : 'Create Account'}
            onPress={() => void handleRegister()}
            disabled={loading}
            style={styles.btn}
          />

          {supportsGoogleSignIn() && (
          <SecondaryButton
            title={loading ? 'Connecting Google...' : 'Continue with Google'}
            onPress={() => void handleGoogleSignUp()}
            disabled={loading}
            style={styles.btn}
          />
          )}

          <SecondaryButton
            title="Existing account? Login"
            onPress={() => router.replace('/auth')}
            style={styles.btn}
          />
        </GlowingCard>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: 16,
    paddingBottom: 40,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  card: { marginBottom: 16 },
  title: { fontFamily: FONT_FAMILIES.display, fontSize: 20, color: THEME.colors.textPrimary, marginBottom: 8 },
  subtitle: { fontFamily: FONT_FAMILIES.body, fontSize: 12, color: THEME.colors.textSecondary, marginBottom: 16 },
  label: { fontFamily: FONT_FAMILIES.bodySemiBold, fontSize: 12, color: THEME.colors.textMuted, marginBottom: 8, marginTop: 8 },
  input: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: 'rgba(8, 7, 13, 0.72)',
    color: THEME.colors.textPrimary,
    fontFamily: FONT_FAMILIES.body,
    fontSize: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  passwordWrap: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: 'rgba(8, 7, 13, 0.72)',
  },
  passwordInput: {
    flex: 1,
    minHeight: 48,
    color: THEME.colors.textPrimary,
    fontFamily: FONT_FAMILIES.body,
    fontSize: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  eyeBtn: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  termsRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 8, marginVertical: 16 },
  termsText: { flex: 1, fontFamily: FONT_FAMILIES.body, fontSize: 12, color: THEME.colors.textSecondary },
  btn: { marginTop: 8, minHeight: 48 },
});
