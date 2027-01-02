import { requireOptionalNativeModule } from 'expo';
import * as SecureStore from 'expo-secure-store';
import { Linking, NativeModules, Platform } from 'react-native';

import type { AndroidUsagePermissionState, DistractingAppSelection } from '../types';
import { ANDROID_FOCUS_GUARD_CAPABILITIES } from './androidCapabilities';

interface NativeFocusGuardBridge {
  pinStudy?: () => Promise<void>;
  releaseStudy?: () => Promise<void>;
  hasUsageStatsPermission?: () => Promise<boolean>;
  openUsageAccessSettings?: () => Promise<void>;
  getLaunchableApps?: () => Promise<{ packageName: string; appName: string }[]>;
  detectForegroundDistractingApp?: (selectedPackages: string[]) => Promise<string | null>;
}

const PREFS_STORAGE_KEY = 'obito_focus_guard_apps_v1';

function getNativeModule(): NativeFocusGuardBridge | null {
  if (Platform.OS !== 'android') return null;
  const mod = NativeModules?.ShinobiFocusGuard as NativeFocusGuardBridge | undefined;
  return mod ?? requireOptionalNativeModule<NativeFocusGuardBridge>('ShinobiFocusGuard');
}

export async function inspectAndroidPermissionState(): Promise<AndroidUsagePermissionState> {
  if (Platform.OS !== 'android') {
    return {
      platform: Platform.OS === 'ios' ? 'ios' : 'web',
      isExpoGo: false,
      requiresDevBuild: false,
      usageStatsGranted: false,
      overlayPermissionGranted: false,
      supportsAppUsageDetection: false,
      supportsHardAppBlocking: false,
    };
  }

  const nativeMod = getNativeModule();
  if (!nativeMod?.hasUsageStatsPermission) {
    return {
      platform: 'android',
      isExpoGo: false,
      requiresDevBuild: true,
      usageStatsGranted: false,
      overlayPermissionGranted: false,
      supportsAppUsageDetection: false,
      supportsHardAppBlocking: false,
    };
  }

  const granted = await nativeMod.hasUsageStatsPermission().catch(() => false);
  return {
    platform: 'android',
    isExpoGo: false,
    requiresDevBuild: false,
    usageStatsGranted: granted,
    overlayPermissionGranted: false,
    supportsAppUsageDetection: granted,
    supportsHardAppBlocking: false, // Detection only; never claims hard OS-level blocking
  };
}

export async function openAndroidUsageAccessSettings(): Promise<{ opened: boolean; reason?: string }> {
  if (Platform.OS !== 'android') {
    return { opened: false, reason: 'Usage Access settings are only available on Android devices.' };
  }
  const nativeMod = getNativeModule();
  if (nativeMod?.openUsageAccessSettings) {
    await nativeMod.openUsageAccessSettings();
    return { opened: true };
  }
  try {
    await Linking.sendIntent('android.settings.USAGE_ACCESS_SETTINGS');
    return { opened: true };
  } catch {
    await Linking.openSettings();
    return { opened: true };
  }
}

export function filterEssentialCommunicationApps(
  apps: DistractingAppSelection[]
): DistractingAppSelection[] {
  const blocked = new Set<string>(ANDROID_FOCUS_GUARD_CAPABILITIES.essentialSystemPackagesAlwaysAllowed);
  return apps.filter((a) => !blocked.has(a.packageName));
}

export async function saveSelectedAppsOnDevice(apps: DistractingAppSelection[]): Promise<void> {
  const safeApps = filterEssentialCommunicationApps(apps);
  const serialized = JSON.stringify(safeApps);
  if (Platform.OS === 'web' && typeof globalThis.localStorage !== 'undefined') {
    globalThis.localStorage.setItem(PREFS_STORAGE_KEY, serialized);
    return;
  }
  await SecureStore.setItemAsync(PREFS_STORAGE_KEY, serialized);
}

export async function loadSelectedAppsOnDevice(
  defaults: DistractingAppSelection[]
): Promise<DistractingAppSelection[]> {
  try {
    if (Platform.OS === 'web' && typeof globalThis.localStorage !== 'undefined') {
      const raw = globalThis.localStorage.getItem(PREFS_STORAGE_KEY);
      if (raw) return filterEssentialCommunicationApps(JSON.parse(raw) as DistractingAppSelection[]);
    } else {
      const raw = await SecureStore.getItemAsync(PREFS_STORAGE_KEY);
      if (raw) return filterEssentialCommunicationApps(JSON.parse(raw) as DistractingAppSelection[]);
    }
  } catch {
    // Fall back safely to defaults
  }
  return filterEssentialCommunicationApps(defaults);
}

export async function detectForegroundDistraction(
  selectedApps: DistractingAppSelection[]
): Promise<string | null> {
  const nativeMod = getNativeModule();
  if (!nativeMod?.detectForegroundDistractingApp) {
    return null;
  }
  const packages = filterEssentialCommunicationApps(selectedApps)
    .filter((a) => a.selected)
    .map((a) => a.packageName);
  if (packages.length === 0) return null;
  return nativeMod.detectForegroundDistractingApp(packages).catch(() => null);
}

export const canPinStudy = () => !!getNativeModule()?.pinStudy;

export async function pinStudy() {
  const mod = getNativeModule();
  if (!mod?.pinStudy) {
    await Linking.sendIntent('android.settings.WELLBEING_SETTINGS').catch(() => Linking.openSettings());
    return;
  }
  await mod.pinStudy();
}

export async function releaseStudy() {
  await getNativeModule()?.releaseStudy?.().catch(() => undefined);
}
