import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { KamuiCinematicBackground } from '@/components/animations/KamuiCinematicBackground';
import { LiveLoginScene } from '@/components/animations/LiveLoginScene';
import { GlassCard, GlowingCard } from '@/components/cards';
import {
  CustomHeader,
  ErrorMessage,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
} from '@/components/common';
import { FONT_FAMILIES, THEME } from '@/constants/theme';
import { LinearGradient } from 'expo-linear-gradient';
import { useFirebaseAuth } from '@/services/firebase/AuthProvider';
import { signInWithGoogleWeb } from '@/services/firebase/googleAuth';
import { resolveAuthenticatedHomeRoute } from '@/services/firebase/studentProfileService';

export default function LoginScreen() {
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const { status, user, configured, signOut } = useFirebaseAuth();

  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [infoText, setInfoText] = useState<string | null>(null);

  const logoEntrance = useSharedValue(reducedMotion ? 1 : 0);
  const sweepX = useSharedValue(-160);
  const floatY = useSharedValue(0);
  const tiltDeg = useSharedValue(0);
  const breatheScale = useSharedValue(1);

  useEffect(() => {
    if (reducedMotion) return;
    logoEntrance.value = withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) });
    sweepX.value = withRepeat(
      withTiming(260, { duration: 2800, easing: Easing.inOut(Easing.ease) }),
      -1,
      false
    );
    floatY.value = withRepeat(
      withSequence(
        withTiming(-10, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
        withTiming(4, { duration: 1100, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    tiltDeg.value = withRepeat(
      withSequence(
        withTiming(-4, { duration: 1400, easing: Easing.inOut(Easing.ease) }),
        withTiming(4, { duration: 1400, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    breatheScale.value = withRepeat(
      withSequence(
        withTiming(1.05, { duration: 1600, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.97, { duration: 1600, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, [breatheScale, floatY, logoEntrance, reducedMotion, sweepX, tiltDeg]);

  useEffect(() => {
    if (status !== 'authenticated' || !user) return;
    if (!user.emailVerified) {
      router.replace('/auth/verify-email');
      return;
    }
    void resolveAuthenticatedHomeRoute(user.uid).then((nextRoute) => {
      if (nextRoute === '/retry') {
        setErrorText('Unable to restore your profile. Check your connection and try again.');
        return;
      }
      router.replace(nextRoute);
    });
  }, [router, status, user]);

  const logoAnimatedStyle = useAnimatedStyle(() => ({
    opacity: logoEntrance.value,
    transform: [
      { translateY: floatY.value },
      { rotate: `${tiltDeg.value}deg` },
      { scale: (0.9 + logoEntrance.value * 0.1) * breatheScale.value },
    ],
  }));

  const sweepAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: sweepX.value }],
  }));

  const handleGoogleSignIn = async () => {
    if (loading) return;
    setErrorText(null);
    setInfoText(null);
    setLoading(true);
    try {
      const outcome = await signInWithGoogleWeb();
      if (outcome.status === 'signed_in' && outcome.nextRoute) {
        router.replace(outcome.nextRoute);
        return;
      }
      if (outcome.message) {
        if (outcome.status === 'needs_linking') {
          setErrorText(outcome.message);
        } else {
          setInfoText(outcome.message);
        }
      }
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Google Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer padded={false}>
      <KamuiCinematicBackground atmosphere="login" />
      <LiveLoginScene />
      <CustomHeader
        title="OBITO AI"
        subtitle="The Shinobi Academy — Login"
        showBackButton={status === 'authenticated'}
        onBackPress={() => router.back()}
      />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Animated.View style={[{ alignItems: 'center', marginBottom: 14, marginTop: 4 }, logoAnimatedStyle]}>
          <View
            style={{
              width: 148,
              height: 148,
              borderRadius: 74,
              borderWidth: 2.5,
              borderColor: '#EF4444',
              backgroundColor: '#FFFFFF',
              overflow: 'hidden',
              shadowColor: '#EF4444',
              shadowOpacity: 0.85,
              shadowRadius: 20,
              shadowOffset: { width: 0, height: 0 },
              elevation: 12,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Image
              source={require('@/assets/images/login-chibi-character.jpg')}
              style={{ width: 142, height: 142 }}
              resizeMode="contain"
              accessibilityLabel="Lively masked shinobi character"
            />
            {!reducedMotion ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  {
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    width: 60,
                  },
                  sweepAnimatedStyle,
                ]}
              >
                <LinearGradient
                  colors={['transparent', 'rgba(255, 23, 79, 0.25)', 'transparent']}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={{ flex: 1 }}
                />
              </Animated.View>
            ) : null}
          </View>
          <Text
            style={{
              fontFamily: FONT_FAMILIES.displayBold,
              fontSize: 22,
              color: THEME.colors.textPrimary,
              letterSpacing: 2.5,
              marginTop: 10,
            }}
          >
            OBITO AI
          </Text>
          <Text
            style={{
              fontFamily: FONT_FAMILIES.nav,
              fontSize: 11,
              color: THEME.colors.textSecondary,
              letterSpacing: 3,
              marginTop: 2,
            }}
          >
            THE SHINOBI ACADEMY
          </Text>
        </Animated.View>
        {!configured ? (
          <GlassCard style={styles.noticeCard}>
            <Text style={styles.noticeTitle}>Firebase Configuration Pending</Text>
            <Text style={styles.noticeBody}>
              Add EXPO_PUBLIC_FIREBASE_* keys to .env to connect live Firebase Authentication.
            </Text>
          </GlassCard>
        ) : null}

        {status === 'authenticated' && user ? (
          <GlowingCard style={styles.card}>
            <Text style={styles.title}>Welcome Back, {user.displayName || 'Shinobi'}</Text>
            <Text style={styles.subtitle}>
              Email: {user.email} • Verified: {user.emailVerified ? 'Yes' : 'Pending'}
            </Text>
            {!user.emailVerified ? (
              <PrimaryButton
                title="Verify Email Address"
                onPress={() => router.push('/auth/verify-email')}
                style={styles.btn}
              />
            ) : (
              <PrimaryButton
                title="Enter Shinobi Dashboard"
                onPress={() => router.replace('/dashboard')}
                style={styles.btn}
              />
            )}
            <SecondaryButton
              title="Sign Out"
              onPress={() => void signOut()}
              style={styles.btn}
            />
          </GlowingCard>
        ) : (
          <GlowingCard style={styles.card}>
            <Text style={styles.title}>Welcome Back, Shinobi!</Text>
            <Text style={styles.subtitle}>Sign in with your OBITO AI Academy account.</Text>

            {errorText ? <ErrorMessage message={errorText} onRetry={() => setErrorText(null)} /> : null}
            {infoText ? <Text style={styles.infoText}>{infoText}</Text> : null}

            <PrimaryButton
              title={loading ? 'Connecting Google...' : 'Continue with Google'}
              onPress={() => void handleGoogleSignIn()}
              disabled={loading}
              style={styles.btn}
            />

            <SecondaryButton
              title="Create Shinobi Account"
              onPress={() => router.push('/auth/register')}
              style={styles.btn}
            />
          </GlowingCard>
        )}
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
  noticeCard: { marginBottom: 16 },
  noticeTitle: { fontFamily: FONT_FAMILIES.displayBold, fontSize: 14, color: THEME.colors.orange, marginBottom: 8 },
  noticeBody: { fontFamily: FONT_FAMILIES.body, fontSize: 12, color: THEME.colors.textSecondary },
  card: { marginBottom: 16 },
  title: { fontFamily: FONT_FAMILIES.display, fontSize: 20, color: THEME.colors.textPrimary, marginBottom: 8 },
  subtitle: { fontFamily: FONT_FAMILIES.body, fontSize: 13, color: THEME.colors.textSecondary, marginBottom: 16 },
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
  eyeBtn: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkRow: {
    alignSelf: 'flex-end',
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 8,
    marginTop: 8,
    marginBottom: 8,
  },
  linkText: { fontFamily: FONT_FAMILIES.bodySemiBold, fontSize: 13, color: THEME.colors.purpleGlow },
  btn: { marginTop: 8, minHeight: 48 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 16 },
  dividerLine: { flex: 1, height: 1, backgroundColor: THEME.colors.border },
  dividerText: { fontFamily: FONT_FAMILIES.bodySemiBold, fontSize: 11, color: THEME.colors.textMuted },
  infoText: { fontFamily: FONT_FAMILIES.bodyMedium, fontSize: 13, color: THEME.colors.success, marginBottom: 8 },
});
