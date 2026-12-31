import { useCallback, useEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import {
  detectForegroundDistraction,
  inspectAndroidPermissionState,
  loadSelectedAppsOnDevice,
  openAndroidUsageAccessSettings,
  saveSelectedAppsOnDevice,
} from '../android/focusProtectionBridge';
import type {
  AndroidUsagePermissionState,
  DistractingAppSelection,
  FocusSessionStatus,
} from '../types';

const DEFAULT_ENTERTAINMENT_APPS: DistractingAppSelection[] = [
  { packageName: 'com.google.android.youtube', appName: 'YouTube', category: 'video', selected: false },
  { packageName: 'com.instagram.android', appName: 'Instagram', category: 'social', selected: false },
  { packageName: 'com.zhiliaoapp.musically', appName: 'Short Video Apps', category: 'video', selected: false },
  { packageName: 'com.netflix.mediaclient', appName: 'Streaming Video', category: 'entertainment', selected: false },
  { packageName: 'com.example.mobilegames', appName: 'Mobile Games', category: 'gaming', selected: false },
];

export function useFocusProtection(sessionStatus: FocusSessionStatus) {
  const [apps, setApps] = useState<DistractingAppSelection[]>(DEFAULT_ENTERTAINMENT_APPS);
  const [permissionState, setPermissionState] = useState<AndroidUsagePermissionState>({
    platform: 'web',
    isExpoGo: false,
    requiresDevBuild: false,
    usageStatsGranted: false,
    overlayPermissionGranted: false,
    supportsAppUsageDetection: false,
    supportsHardAppBlocking: false,
  });
  const [protectionActive, setProtectionActive] = useState(false);
  const [detectedAppPackage, setDetectedAppPackage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const refreshPermissions = useCallback(async () => {
    const next = await inspectAndroidPermissionState();
    setPermissionState((prev) => {
      if (prev.usageStatsGranted && !next.usageStatsGranted) {
        setStatusMessage('Android Usage Access permission was revoked. Protection paused.');
      }
      return next;
    });
  }, []);

  useEffect(() => {
    void loadSelectedAppsOnDevice(DEFAULT_ENTERTAINMENT_APPS).then(setApps);
    void refreshPermissions();
  }, [refreshPermissions]);

  // Re-check permissions when returning from Android Settings or background
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        void refreshPermissions();
      }
    });
    return () => sub.remove();
  }, [refreshPermissions]);

  // Activate protection ONLY during an active study session & when supported
  useEffect(() => {
    const shouldBeActive =
      sessionStatus === 'active' &&
      permissionState.supportsAppUsageDetection &&
      permissionState.usageStatsGranted;

    setProtectionActive(shouldBeActive);
    if (!shouldBeActive) {
      setDetectedAppPackage(null);
      return;
    }

    const interval = setInterval(() => {
      void detectForegroundDistraction(apps).then((pkg) => {
        setDetectedAppPackage(pkg);
      });
    }, 5000);

    return () => clearInterval(interval);
  }, [apps, permissionState.supportsAppUsageDetection, permissionState.usageStatsGranted, sessionStatus]);

  const toggleApp = useCallback((packageName: string) => {
    setApps((prev) => {
      const updated = prev.map((a) =>
        a.packageName === packageName ? { ...a, selected: !a.selected } : a
      );
      void saveSelectedAppsOnDevice(updated);
      return updated;
    });
  }, []);

  const addCustomApp = useCallback((appName: string, packageName: string) => {
    const cleanPkg = packageName.trim();
    const cleanName = appName.trim();
    if (!cleanPkg || !cleanName) return;
    setApps((prev) => {
      if (prev.some((a) => a.packageName === cleanPkg)) return prev;
      const updated: DistractingAppSelection[] = [
        ...prev,
        { packageName: cleanPkg, appName: cleanName, category: 'entertainment', selected: true },
      ];
      void saveSelectedAppsOnDevice(updated);
      return updated;
    });
  }, []);

  const requestUsageAccess = useCallback(async () => {
    const res = await openAndroidUsageAccessSettings();
    if (!res.opened && res.reason) {
      setStatusMessage(res.reason);
    }
  }, []);

  return {
    apps,
    permissionState,
    protectionActive,
    detectedAppPackage,
    statusMessage,
    clearStatusMessage: () => setStatusMessage(null),
    toggleApp,
    addCustomApp,
    requestUsageAccess,
    refreshPermissions,
  };
}
