import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import * as Speech from 'expo-speech';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useMotionPreferences } from '@/hooks/useMotionPreferences';
import { AcademySky, Halo } from '@/components/animations/AcademySky';
import { LoginGuardian } from '@/components/animations/LoginGuardian';
import { ScreenContainer } from '@/components/common/ScreenContainer';
import { FONT_FAMILIES as font } from '@/constants/theme';
import { useFirebaseAuth } from '@/services/firebase/AuthProvider';
import { loginWithEmail } from '@/services/firebase/firebaseAuth';
import { signInWithGoogle, supportsGoogleSignIn } from '@/services/firebase/googlePlatform';
import { resolveAuthenticatedHomeRoute } from '@/services/firebase/studentProfileService';

type Method = 'google' | 'email';
type Destination = '/dashboard' | '/welcome' | '/onboarding';
export default function LoginScreen() {
  const router = useRouter();
  const { status, user, configured, signOut } = useFirebaseAuth();
  const {
    reducedMotion: reduced,
    isAppActive,
    shouldAnimate,
    particleBudget,
  } = useMotionPreferences();
  const { height, width } = useWindowDimensions();
  const [focused, setFocused] = useState(false);
  const active = focused && isAppActive;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const passwordInput = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [focus, setFocus] = useState<'email' | 'password' | null>(null);
  const [visible, setVisible] = useState(false);
  const [voice, setVoice] = useState(false);
  const [busy, setBusy] = useState<Method | null>(null);
  const [failure, setFailure] = useState('');
  const [retry, setRetry] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const initiated = useRef(false);
  const googleRoute = useRef<Destination | null>(null);
  const [enter] = React.useState(() => new Animated.Value(reduced ? 1 : 0));
  const [exit] = React.useState(() => new Animated.Value(0));
  const still = !shouldAnimate || !focused;
  const size = Math.min(
    width * 0.52,
    Math.max(124, Math.min(214, height * 0.225)),
  );

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  useEffect(() => {
    if (reduced) {
      enter.setValue(1);
      return;
    }
    const animation = Animated.timing(enter, {
      toValue: 1,
      duration: 1050,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [enter, reduced]);

  // Only the auth observer can trigger navigation. Wait for Google's profile write first.
  useEffect(() => {
    if (!active || busy || status !== 'authenticated' || !user) return;
    if (!user.emailVerified) {
      router.replace('/auth/verify-email');
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function finish(uid: string) {
      try {
        const route =
          googleRoute.current ?? (await resolveAuthenticatedHomeRoute(uid));
        if (cancelled) return;
        if (route === '/retry') throw new Error();
        if (!initiated.current) {
          router.replace(route);
          return;
        }
        if (voice) {
          try {
            Speech.speak('Welcome to the Shinobi Academy.', {
              language: 'en-US',
              rate: 0.98,
            });
          } catch {
            /* Voice is optional. */
          }
        }
        if (reduced) {
          router.replace(route);
          return;
        }
        setLeaving(true);
        exit.setValue(0);
        Animated.timing(exit, {
          toValue: 1,
          duration: 620,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }).start();
        timer = setTimeout(() => {
          if (!cancelled) router.replace(route);
        }, 640);
      } catch {
        if (!cancelled)
          setFailure(
            'Could not load your profile. Check your connection and try again.',
          );
      }
    }
    void finish(user.uid);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      exit.stopAnimation();
    };
  }, [active, busy, exit, reduced, retry, router, status, user, voice]);

  async function submit(method: Method) {
    if (busy || !configured || leaving) return;
    setFailure('');
    googleRoute.current = null;
    initiated.current = true;
    setBusy(method);
    try {
      if (method === 'email') {
        await loginWithEmail(email, password);
        setPassword('');
      } else {
        const result = await signInWithGoogle();
        if (result.status === 'signed_in')
          googleRoute.current = result.nextRoute ?? null;
        else {
          initiated.current = false;
          if (result.status !== 'cancelled')
            setFailure(
              result.message || 'Google sign-in failed. Please try again.',
            );
        }
      }
    } catch (err) {
      initiated.current = false;
      setFailure(
        err instanceof Error ? err.message : 'Could not sign in. Try again.',
      );
    } finally {
      setBusy(null);
    }
  }

  const disabled = !!busy || !configured || leaving;
  const fade = (start: number, end: number) =>
    enter.interpolate({
      inputRange: [start, end],
      outputRange: [0, 1],
      extrapolate: 'clamp',
    });
  const fieldStyle = (key: typeof focus) => [
    s.field,
    focus === key && s.focused,
  ];
  return (
    <ScreenContainer padded={false}>
      <AcademySky count={particleBudget} still={still} />
      <KeyboardAvoidingView
        style={s.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={s.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={s.shell}>
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: voice }}
              accessibilityLabel="Spoken welcome after sign-in"
              onPress={() => setVoice((v) => !v)}
              style={s.sound}
            >
              <Ionicons
                name={voice ? 'volume-high-outline' : 'volume-mute-outline'}
                color="#fff1e3"
                size={20}
              />
            </Pressable>
            <Animated.View
              style={{
                height: size,
                width: size,
                opacity: fade(0, 0.45),
                transform: [
                  {
                    translateY: enter.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-16, 0],
                    }),
                  },
                ],
              }}
            >
              <Halo still={still} />
              <LoginGuardian
                still={still}
                focus={focus}
                tracking={Math.min(0.38, -0.38 + email.length * 0.031)}
              />
            </Animated.View>
            <Animated.View style={[s.brand, { opacity: fade(0.18, 0.68) }]}>
              <Text style={s.logo}>
                OBITO <Text style={s.red}>AI</Text>
              </Text>
              <Text style={s.caption}>THE SHINOBI ACADEMY</Text>
            </Animated.View>
            <Animated.View
              style={[
                s.card,
                {
                  opacity: fade(0.36, 1),
                  transform: [
                    {
                      translateY: enter.interpolate({
                        inputRange: [0, 1],
                        outputRange: [34, 0],
                      }),
                    },
                  ],
                },
              ]}
            >
              <LinearGradient
                pointerEvents="none"
                colors={['#401a298c', '#17142233', 'transparent']}
                style={StyleSheet.absoluteFill}
              />
              <Text accessibilityRole="header" style={s.heading}>
                Welcome back
              </Text>
              {!configured && (
                <Text style={s.error}>
                  Sign-in is unavailable. Check your Firebase configuration.
                </Text>
              )}
              {!!failure && (
                <Text
                  accessibilityRole="alert"
                  accessibilityLiveRegion="polite"
                  style={s.error}
                >
                  {failure}
                </Text>
              )}
              {status === 'loading' || status === 'authenticated' ? (
                <>
                  {failure ? (
                    <Pressable
                      style={s.action}
                      onPress={() => {
                        setFailure('');
                        setRetry((n) => n + 1);
                      }}
                    >
                      <Text style={s.link}>Try again</Text>
                    </Pressable>
                  ) : (
                    <ActivityIndicator style={s.action} color="#ff766f" />
                  )}
                  {status === 'authenticated' && !leaving && (
                    <Pressable
                      style={s.action}
                      onPress={() => {
                        initiated.current = false;
                        googleRoute.current = null;
                        setFailure('');
                        void signOut();
                      }}
                    >
                      <Text style={s.link}>Sign out</Text>
                    </Pressable>
                  )}
                </>
              ) : (
                <>
                  <View style={fieldStyle('email')}>
                    <Ionicons name="mail-outline" size={19} color="#d2c5d2" />
                    <TextInput
                      accessibilityLabel="Email address"
                      placeholder="Email address"
                      placeholderTextColor="#b7abba"
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="email"
                      keyboardType="email-address"
                      value={email}
                      onChangeText={setEmail}
                      style={s.input}
                      onFocus={() => setFocus('email')}
                      onBlur={() => setFocus(null)}
                      returnKeyType="next"
                      onSubmitEditing={() => passwordInput.current?.focus()}
                      editable={!disabled}
                    />
                  </View>
                  <View style={fieldStyle('password')}>
                    <Ionicons
                      name="lock-closed-outline"
                      size={19}
                      color="#d2c5d2"
                    />
                    <TextInput
                      ref={passwordInput}
                      accessibilityLabel="Password"
                      placeholder="Password"
                      placeholderTextColor="#b7abba"
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="current-password"
                      value={password}
                      onChangeText={setPassword}
                      style={s.input}
                      secureTextEntry={!visible}
                      onFocus={() => setFocus('password')}
                      onBlur={() => setFocus(null)}
                      returnKeyType="go"
                      onSubmitEditing={() => void submit('email')}
                      editable={!disabled}
                    />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        visible ? 'Hide password' : 'Show password'
                      }
                      style={s.eye}
                      onPress={() => setVisible((v) => !v)}
                    >
                      <Ionicons
                        name={visible ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color="#d2c5d2"
                      />
                    </Pressable>
                  </View>
                  <Pressable
                    accessibilityRole="link"
                    disabled={disabled}
                    style={s.forgot}
                    onPress={() => router.push('/auth/forgot-password')}
                  >
                    <Text style={s.link}>Forgot password?</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={disabled}
                    onPress={() => void submit('email')}
                    style={({ pressed }) => [s.primary, pressed && s.pressed]}
                  >
                    <LinearGradient
                      colors={['#e32742', '#b40d30']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={s.row}
                    >
                      {busy === 'email' ? (
                        <ActivityIndicator color="white" />
                      ) : (
                        <>
                          <Text style={s.buttonText}>Sign in</Text>
                          <Ionicons
                            name="arrow-forward"
                            size={20}
                            color="white"
                          />
                        </>
                      )}
                    </LinearGradient>
                  </Pressable>
                  {supportsGoogleSignIn() && (
                    <Pressable
                      accessibilityRole="button"
                      disabled={disabled}
                      onPress={() => void submit('google')}
                      style={({ pressed }) => [
                        s.row,
                        s.google,
                        pressed && s.pressed,
                      ]}
                    >
                      <Ionicons name="logo-google" size={18} color="#fff" />
                      <Text style={s.buttonText}>
                        {busy === 'google'
                          ? 'Connecting…'
                          : 'Continue with Google'}
                      </Text>
                    </Pressable>
                  )}
                  <Pressable
                    accessibilityRole="link"
                    disabled={disabled}
                    style={s.action}
                    onPress={() => router.push('/auth/register')}
                  >
                    <Text style={s.muted}>
                      New here? <Text style={s.link}>Create account</Text>
                    </Text>
                  </Pressable>
                </>
              )}
            </Animated.View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      {leaving && (
        <View style={s.portal}>
          <Animated.View
            style={{
              width: 160,
              height: 160,
              borderRadius: 80,
              backgroundColor: '#140a18',
              transform: [
                {
                  scale: exit.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.02, Math.hypot(width, height) / 140],
                  }),
                },
                {
                  rotate: exit.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', '165deg'],
                  }),
                },
              ],
            }}
          >
            <Halo still />
          </Animated.View>
        </View>
      )}
    </ScreenContainer>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 18,
  },
  shell: { width: '100%', maxWidth: 426, alignItems: 'center' },
  sound: {
    position: 'absolute',
    top: 0,
    right: 0,
    zIndex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#140e1b88',
    borderWidth: 1,
    borderColor: '#ffffff26',
  },
  brand: { alignItems: 'center', marginTop: 10, marginBottom: 22 },
  logo: {
    fontFamily: font.display,
    fontSize: 32,
    letterSpacing: 2,
    color: '#fff6ea',
  },
  red: { color: '#ff515a' },
  caption: {
    fontFamily: font.bodySemiBold,
    color: '#ffd3c2',
    fontSize: 11,
    letterSpacing: 3.3,
    marginTop: 4,
  },
  card: {
    width: '100%',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 8,
    borderRadius: 26,
    backgroundColor: '#16131fde',
    borderWidth: 1,
    borderColor: '#ffffff28',
    overflow: 'hidden',
  },
  heading: {
    fontFamily: font.bodyBold,
    fontSize: 24,
    color: '#fff7f1',
    marginBottom: 6,
  },
  field: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#49404e',
    backgroundColor: '#0b0913dd',
    paddingLeft: 14,
    borderRadius: 14,
    minHeight: 54,
  },
  focused: { borderColor: '#ff6d71', backgroundColor: '#21121c' },
  input: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 10,
    paddingVertical: 13,
    fontFamily: font.body,
    fontSize: 16,
    color: '#fff',
  },
  eye: {
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  forgot: { alignSelf: 'flex-end', minHeight: 48, justifyContent: 'center' },
  link: { fontFamily: font.bodySemiBold, fontSize: 14, color: '#ff9396' },
  primary: { borderRadius: 14, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 52,
    padding: 10,
  },
  google: {
    marginTop: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#ffb0ad66',
    backgroundColor: '#2b202e',
    boxShadow: '0 0 12px #fa394329',
  },
  pressed: { opacity: 0.76 },
  buttonText: { fontFamily: font.bodyBold, fontSize: 16, color: 'white' },
  action: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 5,
  },
  muted: { fontFamily: font.body, fontSize: 14, color: '#d3c6d6' },
  error: {
    color: '#ffb5b9',
    fontFamily: font.body,
    fontSize: 14,
    marginTop: 8,
  },
  portal: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
