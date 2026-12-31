import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput } from 'react-native';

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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const handleSendOtp = async () => {
    if (loading) return;
    const trimmed = email.trim().toLowerCase();
    if (!EMAIL_RE.test(trimmed)) {
      setErrorText('Please enter a valid registered email address.');
      return;
    }

    setErrorText(null);
    setLoading(true);
    try {
      await apiRequest<{ message: string; expiresInSeconds: number; resendAfterSeconds: number }>(
        '/auth/password-reset/request-otp',
        {
          method: 'POST',
          body: { email: trimmed },
        }
      );
      router.push({
        pathname: '/auth/verify-otp',
        params: { email: trimmed },
      });
    } catch (err) {
      setErrorText(
        err instanceof Error
          ? err.message
          : 'Unable to send verification code. Please try again later.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer>
      <KamuiCinematicBackground atmosphere="login" />
      <CustomHeader
        title="PASSWORD RECOVERY"
        subtitle="Reset Your Shinobi Credentials"
        showBackButton
        onBackPress={() => router.back()}
      />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <GlowingCard>
          <Text style={styles.title}>Recover your access</Text>
          <Text style={styles.subtitle}>
            Enter your email to request a 6-digit verification code.
          </Text>

          {errorText ? <ErrorMessage message={errorText} onRetry={() => setErrorText(null)} /> : null}

          <Text style={styles.label}>Registered Email Address</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="Enter your email address"
            placeholderTextColor={THEME.colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            accessibilityLabel="Registered email address"
            style={styles.input}
          />

          <PrimaryButton
            title={loading ? 'Sending OTP...' : 'Send OTP'}
            onPress={() => void handleSendOtp()}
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
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40, width: '100%', maxWidth: 480, alignSelf: 'center' },
  title: { fontFamily: FONT_FAMILIES.display, fontSize: 20, color: THEME.colors.textPrimary, marginBottom: 4 },
  subtitle: { fontFamily: FONT_FAMILIES.body, fontSize: 13, color: THEME.colors.textSecondary, marginBottom: 14 },
  label: { fontFamily: FONT_FAMILIES.nav, fontSize: 12, color: THEME.colors.textMuted, marginBottom: 6 },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: 'rgba(8, 7, 13, 0.72)',
    color: THEME.colors.textPrimary,
    fontFamily: FONT_FAMILIES.body,
    fontSize: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 48,
    marginBottom: 14,
  },
  btn: { marginTop: 8 },
});
