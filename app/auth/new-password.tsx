import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { KamuiCinematicBackground } from '@/components/animations';
import { GlowingCard } from '@/components/cards';
import {
  CustomHeader,
  ErrorMessage,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '@/components/common';
import { FONT_FAMILIES, THEME } from '@/constants/theme';
import { apiRequest } from '@/services/api/client';

export default function NewPasswordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ resetToken?: string }>();
  const resetToken = typeof params.resetToken === 'string' ? params.resetToken.trim() : '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  if (!resetToken) {
    return (
      <ScreenContainer>
        <KamuiCinematicBackground atmosphere="login" />
        <CustomHeader
          title="CREATE NEW PASSWORD"
          subtitle="Authorization Required"
          showBackButton
          onBackPress={() => router.replace('/auth/forgot-password')}
        />
        <ScrollView contentContainerStyle={styles.scroll}>
          <GlowingCard>
            <Text style={styles.title}>Verification Required</Text>
            <Text style={styles.subtitle}>
              Please verify your email using a 6-digit OTP before creating a new password.
            </Text>
            <PrimaryButton
              title="Go to Forgot Password"
              onPress={() => router.replace('/auth/forgot-password')}
              style={styles.btn}
            />
          </GlowingCard>
        </ScrollView>
      </ScreenContainer>
    );
  }

  const handleSubmit = async () => {
    if (loading) return;
    if (newPassword.length < 8) {
      setErrorText('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorText('Passwords do not match.');
      return;
    }

    setErrorText(null);
    setLoading(true);
    try {
      await apiRequest('/auth/password-reset/confirm', {
        method: 'POST',
        body: { resetToken, newPassword },
      });
      router.replace('/auth/password-reset-success');
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer>
      <KamuiCinematicBackground atmosphere="login" />
      <CustomHeader
        title="CREATE NEW PASSWORD"
        subtitle="Secure Your Shinobi Account"
        showBackButton
        onBackPress={() => router.replace('/auth/forgot-password')}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <GlowingCard>
            <Text style={styles.title}>Create a new password</Text>
            <Text style={styles.subtitle}>
              Choose a strong password with at least 8 characters.
            </Text>

            {errorText ? <ErrorMessage message={errorText} onRetry={() => setErrorText(null)} /> : null}

            <Text style={styles.label}>New Password</Text>
            <View style={styles.inputRow}>
              <TextInput
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="At least 8 characters"
                placeholderTextColor={THEME.colors.textMuted}
                secureTextEntry={!showNew}
                accessibilityLabel="New password"
                style={styles.inputFlex}
              />
              <Pressable onPress={() => setShowNew((v) => !v)} style={styles.toggleBtn}>
                <Text style={styles.toggleText}>{showNew ? 'Hide' : 'Show'}</Text>
              </Pressable>
            </View>

            <Text style={styles.label}>Confirm New Password</Text>
            <View style={styles.inputRow}>
              <TextInput
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Re-enter your new password"
                placeholderTextColor={THEME.colors.textMuted}
                secureTextEntry={!showConfirm}
                accessibilityLabel="Confirm new password"
                style={styles.inputFlex}
              />
              <Pressable onPress={() => setShowConfirm((v) => !v)} style={styles.toggleBtn}>
                <Text style={styles.toggleText}>{showConfirm ? 'Hide' : 'Show'}</Text>
              </Pressable>
            </View>

            <PrimaryButton
              title={loading ? 'Updating Password...' : 'Update Password'}
              onPress={() => void handleSubmit()}
              disabled={loading}
              style={styles.btn}
            />

            <SecondaryButton
              title="Back to Login"
              onPress={() => router.replace('/auth')}
              style={styles.btn}
            />
          </GlowingCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40, width: '100%', maxWidth: 480, alignSelf: 'center' },
  title: { fontFamily: FONT_FAMILIES.display, fontSize: 20, color: THEME.colors.textPrimary, marginBottom: 4 },
  subtitle: { fontFamily: FONT_FAMILIES.body, fontSize: 13, color: THEME.colors.textSecondary, marginBottom: 14 },
  label: { fontFamily: FONT_FAMILIES.nav, fontSize: 12, color: THEME.colors.textMuted, marginBottom: 6 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: 'rgba(8, 7, 13, 0.72)',
    marginBottom: 14,
  },
  inputFlex: {
    flex: 1,
    color: THEME.colors.textPrimary,
    fontFamily: FONT_FAMILIES.body,
    fontSize: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 48,
  },
  toggleBtn: { paddingHorizontal: 14, minHeight: 48, justifyContent: 'center' },
  toggleText: { fontFamily: FONT_FAMILIES.nav, fontSize: 12, color: '#EF4444' },
  btn: { marginTop: 8 },
});
