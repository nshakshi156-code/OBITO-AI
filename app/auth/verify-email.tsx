import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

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
import { useFirebaseAuth } from '@/services/firebase/AuthProvider';
import { resendVerificationEmail } from '@/services/firebase/firebaseAuth';
import { resolveAuthenticatedHomeRoute } from '@/services/firebase/studentProfileService';

export default function VerifyEmailScreen() {
  const router = useRouter();
  const { user, refresh, signOut } = useFirebaseAuth();

  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [infoText, setInfoText] = useState<string | null>(null);

  const handleResend = async () => {
    setErrorText(null);
    setInfoText(null);
    setLoading(true);
    try {
      await resendVerificationEmail();
      setInfoText('Verification email sent. Please check your inbox.');
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to send verification email.');
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshStatus = async () => {
    setErrorText(null);
    setInfoText(null);
    setLoading(true);
    try {
      await refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer>
      <KamuiCinematicBackground atmosphere="login" />
      <CustomHeader
        title="EMAIL VERIFICATION"
        subtitle="Confirm Your Shinobi Identity"
        showBackButton
        onBackPress={() => router.replace('/auth')}
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        <GlowingCard>
          <Text style={styles.title}>
            {user?.emailVerified ? 'Email Verified!' : 'Verify Your Email Address'}
          </Text>
          <Text style={styles.subtitle}>
            {user
              ? `Account: ${user.email}\nStatus: ${
                  user.emailVerified
                    ? 'Confirmed by Firebase Authentication'
                    : 'Unverified — please click the verification link sent to your inbox.'
                }`
              : 'No active Firebase user session. Sign in to check verification status.'}
          </Text>

          {errorText ? <ErrorMessage message={errorText} onRetry={() => setErrorText(null)} /> : null}
          {infoText ? <Text style={styles.infoText}>{infoText}</Text> : null}

          {user?.emailVerified ? (
            <PrimaryButton
              title="Continue to Shinobi Academy"
              onPress={() => {
                void resolveAuthenticatedHomeRoute(user.uid).then((route) => {
                  if (route === '/retry') {
                    setErrorText('Unable to restore your profile. Check your connection and try again.');
                    return;
                  }
                  router.replace(route);
                });
              }}
              style={styles.btn}
            />
          ) : (
            <>
              <PrimaryButton
                title={loading ? 'Checking...' : 'Refresh Verification Status'}
                onPress={() => void handleRefreshStatus()}
                disabled={loading}
                style={styles.btn}
              />
              <SecondaryButton
                title="Resend Verification Email"
                onPress={() => void handleResend()}
                disabled={loading}
                style={styles.btn}
              />
            </>
          )}

          <SecondaryButton
            title="Sign Out & Return to Login"
            onPress={() => {
              void signOut();
              router.replace('/auth');
            }}
            style={styles.btn}
          />
        </GlowingCard>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  title: { fontFamily: FONT_FAMILIES.display, fontSize: 20, color: THEME.colors.textPrimary, marginBottom: 6 },
  subtitle: { fontFamily: FONT_FAMILIES.body, fontSize: 13, color: THEME.colors.textSecondary, lineHeight: 20, marginBottom: 16 },
  infoText: { fontFamily: FONT_FAMILIES.bodyMedium, fontSize: 13, color: THEME.colors.success, marginBottom: 12 },
  btn: { marginTop: 8 },
});
