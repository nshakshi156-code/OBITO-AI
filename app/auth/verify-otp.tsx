import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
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

const OTP_LENGTH = 6;
const RESEND_SECONDS = 60;

function maskEmailAddress(raw: string): string {
  const [local, domain] = raw.split('@');
  if (!local || !domain) return raw || 'your email address';
  return `${local[0]}${'*'.repeat(Math.min(5, Math.max(2, local.length - 1)))}@${domain}`;
}

export default function VerifyOtpScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const email = typeof params.email === 'string' ? params.email.trim().toLowerCase() : '';

  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(RESEND_SECONDS);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [infoText, setInfoText] = useState<string | null>(null);

  const inputRefs = useRef<Array<React.ElementRef<typeof TextInput> | null>>([]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const handleDigitChange = (index: number, raw: string) => {
    setErrorText(null);
    const cleaned = raw.replace(/\D/g, '');

    // Handle full paste of 6 digits into any box
    if (cleaned.length > 1) {
      const next = Array(OTP_LENGTH).fill('');
      for (let i = 0; i < Math.min(cleaned.length, OTP_LENGTH); i++) {
        next[i] = cleaned[i];
      }
      setDigits(next);
      const focusIdx = Math.min(cleaned.length, OTP_LENGTH - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    setDigits(next);
    if (cleaned && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (index: number, key: string) => {
    if (key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerify = async () => {
    if (loading) return;
    if (!email) {
      setErrorText('Missing email session. Please start again from Forgot Password.');
      return;
    }
    const otp = digits.join('');
    if (otp.length !== OTP_LENGTH) {
      setErrorText('Please enter all 6 digits of your verification code.');
      return;
    }

    setErrorText(null);
    setInfoText(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ verified: boolean; resetToken: string }>(
        '/auth/password-reset/verify-otp',
        {
          method: 'POST',
          body: { email, otp },
        }
      );
      router.replace({
        pathname: '/auth/new-password',
        params: { resetToken: res.resetToken },
      });
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Invalid or expired verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resending || countdown > 0 || !email) return;
    setErrorText(null);
    setInfoText(null);
    setResending(true);
    try {
      await apiRequest('/auth/password-reset/request-otp', {
        method: 'POST',
        body: { email },
      });
      setDigits(Array(OTP_LENGTH).fill(''));
      setCountdown(RESEND_SECONDS);
      setInfoText('A new 6-digit verification code has been sent.');
      inputRefs.current[0]?.focus();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to resend verification code.');
    } finally {
      setResending(false);
    }
  };

  return (
    <ScreenContainer>
      <KamuiCinematicBackground atmosphere="login" />
      <CustomHeader
        title="OTP VERIFICATION"
        subtitle="Enter Your 6-Digit Code"
        showBackButton
        onBackPress={() => router.replace('/auth/forgot-password')}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <GlowingCard>
            <Text style={styles.title}>Verify your identity</Text>
            <Text style={styles.subtitle}>
              Enter the 6-digit code sent to {maskEmailAddress(email)}. It expires in 5 minutes.
            </Text>

            {errorText ? <ErrorMessage message={errorText} onRetry={() => setErrorText(null)} /> : null}
            {infoText ? <Text style={styles.infoText}>{infoText}</Text> : null}

            <View style={styles.otpRow}>
              {digits.map((d, idx) => (
                <TextInput
                  key={idx}
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  value={d}
                  onChangeText={(txt) => handleDigitChange(idx, txt)}
                  onKeyPress={({ nativeEvent }) => handleKeyPress(idx, nativeEvent.key)}
                  keyboardType="number-pad"
                  maxLength={OTP_LENGTH}
                  selectTextOnFocus
                  accessibilityLabel={`OTP digit ${idx + 1}`}
                  style={[styles.otpBox, d ? styles.otpBoxFilled : null]}
                />
              ))}
            </View>

            <PrimaryButton
              title={loading ? 'Verifying...' : 'Verify OTP'}
              onPress={() => void handleVerify()}
              disabled={loading}
              style={styles.btn}
            />

            <SecondaryButton
              title={
                resending
                  ? 'Sending...'
                  : countdown > 0
                  ? `Resend OTP (${countdown}s)`
                  : 'Resend OTP'
              }
              onPress={() => void handleResend()}
              disabled={resending || countdown > 0}
              style={styles.btn}
            />

            <SecondaryButton
              title="Back to Forgot Password"
              onPress={() => router.replace('/auth/forgot-password')}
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
  subtitle: { fontFamily: FONT_FAMILIES.body, fontSize: 13, color: THEME.colors.textSecondary, marginBottom: 16 },
  infoText: { fontFamily: FONT_FAMILIES.bodyMedium, fontSize: 13, color: THEME.colors.success, marginBottom: 12 },
  otpRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginBottom: 18 },
  otpBox: {
    flex: 1,
    minHeight: 54,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: 'rgba(8, 7, 13, 0.82)',
    color: THEME.colors.textPrimary,
    fontFamily: FONT_FAMILIES.display,
    fontSize: 22,
    textAlign: 'center',
  },
  otpBoxFilled: {
    borderColor: '#EF4444',
  },
  btn: { marginTop: 8 },
});
