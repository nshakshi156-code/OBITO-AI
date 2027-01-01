import '../global.css';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import {
  Exo2_400Regular,
  Exo2_500Medium,
  Exo2_600SemiBold,
  Exo2_700Bold,
} from '@expo-google-fonts/exo-2';
import {
  Orbitron_700Bold,
  Orbitron_800ExtraBold,
} from '@expo-google-fonts/orbitron';
import {
  Rajdhani_600SemiBold,
  Rajdhani_700Bold,
} from '@expo-google-fonts/rajdhani';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ObitoSplashOverlay } from '@/components/animations';
import { AppErrorBoundary } from '@/components/common/AppErrorBoundary';
import { GlobalCompanionHost } from '@/components/companion/GlobalCompanionHost';
import { THEME } from '@/constants/theme';
import { FirebaseAuthProvider, useFirebaseAuth } from '@/services/firebase/AuthProvider';
import { useOfflineStore } from '@/stores/useOfflineStore';

function RootSplashGate({
  splashVisible,
  onFinish,
}: {
  splashVisible: boolean;
  onFinish: () => void;
}) {
  const { status } = useFirebaseAuth();
  if (!splashVisible) return null;
  return <ObitoSplashOverlay loading={status === 'loading'} onFinish={onFinish} />;
}

export default function RootLayout() {
  const [splashVisible, setSplashVisible] = useState(true);
  const initConnectivity = useOfflineStore((s) => s.initConnectivity);

  useEffect(() => {
    const cleanup = initConnectivity();
    return cleanup;
  }, [initConnectivity]);
  const [fontsLoaded] = useFonts({
    Orbitron_700Bold,
    Orbitron_800ExtraBold,
    Rajdhani_600SemiBold,
    Rajdhani_700Bold,
    Exo2_400Regular,
    Exo2_500Medium,
    Exo2_600SemiBold,
    Exo2_700Bold,
  });

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, backgroundColor: THEME.colors.background }}>
        <ObitoSplashOverlay loading onFinish={() => setSplashVisible(false)} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <FirebaseAuthProvider>
        <AppErrorBoundary>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: THEME.colors.background },
            animation: 'fade',
            animationDuration: 250,
          }}
        >
        <Stack.Screen name="index" />
        <Stack.Screen name="welcome" />
        <Stack.Screen name="auth/index" />
        <Stack.Screen name="auth/register" />
        <Stack.Screen name="auth/forgot-password" />
        <Stack.Screen name="auth/verify-email" />
        <Stack.Screen name="onboarding/index" />
        <Stack.Screen name="dashboard/index" />
        <Stack.Screen name="dashboard/profile" />
        <Stack.Screen name="settings/index" />
        <Stack.Screen name="notifications/index" />
        <Stack.Screen name="modules/sharingan-ai" />
        <Stack.Screen name="modules/obito-live" />
        <Stack.Screen name="modules/obito-socrates" />
        <Stack.Screen name="modules/kamui-library" />
        <Stack.Screen name="modules/curriculum" />
        <Stack.Screen name="modules/shinobi-missions" />
        <Stack.Screen name="modules/tsukuyomi" />
        <Stack.Screen name="modules/scrolls" />
        <Stack.Screen name="modules/training-ground" />
        <Stack.Screen name="modules/hokage-exam" />
        <Stack.Screen name="modules/shinobi-quest" />
        <Stack.Screen name="modules/shinobi-arcade" />
        <Stack.Screen name="modules/rinnegan" />
        <Stack.Screen name="modules/leaderboards" />
        <Stack.Screen name="modules/akatsuki" />
        <Stack.Screen name="modules/power-evolution" />
        <Stack.Screen name="modules/forge-mode" />
        <Stack.Screen name="modules/focus-guard" />
        {__DEV__ ? <Stack.Screen name="development" /> : null}
        {__DEV__ ? <Stack.Screen name="design-preview" /> : null}
        </Stack>
        <GlobalCompanionHost />
        </AppErrorBoundary>
        <RootSplashGate
          splashVisible={splashVisible}
          onFinish={() => setSplashVisible(false)}
        />
      </FirebaseAuthProvider>
    </SafeAreaProvider>
  );
}
