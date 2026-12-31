import { Platform } from 'react-native';

import type { AndroidUsagePermissionState } from '../types';

/**
 * Phase 1 Android Capability Descriptor.
 * Documents what Android supports natively via UsageStatsManager + Expo Dev Build,
 * and explicitly excludes AccessibilityService workarounds or hidden monitoring.
 */
export const ANDROID_FOCUS_GUARD_CAPABILITIES = {
  requiredPermission: 'android.permission.PACKAGE_USAGE_STATS',
  optionalOverlayPermission: 'android.permission.SYSTEM_ALERT_WINDOW',
  minimumAndroidApiForUsageStats: 22, // Android 5.1+
  recommendedTargetApi: 34, // Android 14
  requiresExpoDevBuildOrPrebuild: true,
  worksInExpoGo: false,
  excludedSensitivePermissions: [
    'android.permission.BIND_ACCESSIBILITY_SERVICE',
    'android.permission.CALL_PHONE',
    'android.permission.READ_CALL_LOG',
  ],
  essentialSystemPackagesAlwaysAllowed: [
    'com.android.dialer',
    'com.google.android.dialer',
    'com.android.phone',
    'com.android.emergency',
    'com.android.settings',
  ],
} as const;

export function getInitialAndroidCapabilityState(): AndroidUsagePermissionState {
  const isAndroid = Platform.OS === 'android';
  return {
    platform: Platform.OS === 'android' ? 'android' : Platform.OS === 'ios' ? 'ios' : 'web',
    isExpoGo: false,
    requiresDevBuild: isAndroid,
    usageStatsGranted: false,
    overlayPermissionGranted: false,
    supportsAppUsageDetection: isAndroid,
    supportsHardAppBlocking: false, // Requires native Dev Build module + user-approved overlay/DNS/Focus API
  };
}
