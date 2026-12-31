import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Redirect } from 'expo-router';

import { KAMUI_NIGHTFALL } from '@/constants/theme';
import { useFirebaseAuth } from '@/services/firebase/AuthProvider';
import { resolveAuthenticatedHomeRoute } from '@/services/firebase/studentProfileService';
import { useAppStore } from '@/stores/useAppStore';

export default function IndexScreen() {
  const { status, user } = useFirebaseAuth();
  const storeOnboardingCompleted = useAppStore((s) => s.onboardingCompleted);
  const [resolvedRoute, setResolvedRoute] = useState<'/dashboard' | '/onboarding' | null>(null);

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
      setResolvedRoute(route === '/onboarding' ? '/onboarding' : '/dashboard');
    });

    return () => {
      active = false;
    };
  }, [status, storeOnboardingCompleted, user]);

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

  return <Redirect href={targetRoute} />;
}
