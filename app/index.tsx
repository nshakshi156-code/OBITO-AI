import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Redirect } from 'expo-router';

import { KAMUI_NIGHTFALL } from '@/constants/theme';
import { useFirebaseAuth } from '@/services/firebase/AuthProvider';
import { resolveAuthenticatedHomeRoute } from '@/services/firebase/studentProfileService';
import { useAppStore } from '@/stores/useAppStore';

export default function IndexScreen() {
  const { status, user } = useFirebaseAuth();
  const storeOnboardingCompleted = useAppStore((s) => s.onboardingCompleted);
  const [resolvedRoute, setResolvedRoute] = useState<
    '/dashboard' | '/onboarding' | '/retry' | null
  >(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    if (status !== 'authenticated' || !user || !user.emailVerified) {
      return () => {
        active = false;
      };
    }

    if (storeOnboardingCompleted) {
      return () => {
        active = false;
      };
    }

    void resolveAuthenticatedHomeRoute(user.uid).then((route) => {
      if (!active) return;
      // Returning authenticated students who completed onboarding go directly to /dashboard.
      setResolvedRoute(
        route === '/onboarding'
          ? '/onboarding'
          : route === '/retry'
            ? '/retry'
            : '/dashboard'
      );
    });

    return () => {
      active = false;
    };
  }, [retryCount, status, storeOnboardingCompleted, user]);

  if (status === 'loading') {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: KAMUI_NIGHTFALL.colors.voidBlack,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ActivityIndicator size="large" color={KAMUI_NIGHTFALL.colors.crimson} />
      </View>
    );
  }

  if (status !== 'authenticated' || !user) {
    return <Redirect href="/auth" />;
  }

  if (!user.emailVerified) {
    return <Redirect href="/auth/verify-email" />;
  }

  const targetRoute = storeOnboardingCompleted ? '/dashboard' : resolvedRoute;

  if (!targetRoute) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: KAMUI_NIGHTFALL.colors.voidBlack,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ActivityIndicator size="large" color={KAMUI_NIGHTFALL.colors.crimson} />
      </View>
    );
  }

  if (targetRoute === '/retry') {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: KAMUI_NIGHTFALL.colors.voidBlack,
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
          gap: 12,
        }}
      >
        <Text style={{ color: '#F9FAFB', fontSize: 18, fontWeight: '800', textAlign: 'center' }}>
          Unable to restore your profile
        </Text>
        <Text style={{ color: '#9CA3AF', textAlign: 'center' }}>
          Firebase profile retrieval failed. Check your connection and try again.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setResolvedRoute(null);
            setRetryCount((count) => count + 1);
          }}
          style={{
            minHeight: 48,
            paddingHorizontal: 20,
            borderRadius: 12,
            backgroundColor: '#991B1B',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  return <Redirect href={targetRoute} />;
}
