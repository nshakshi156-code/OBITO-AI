import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GlassCard } from '@/components/cards';
import { SecondaryButton } from '@/components/common';
import { FONT_FAMILIES, THEME } from '@/constants/theme';

import type { AndroidUsagePermissionState, DistractingAppSelection } from '../types';

interface FocusProtectionCardProps {
  apps: DistractingAppSelection[];
  permissionState: AndroidUsagePermissionState;
  protectionActive: boolean;
  detectedAppPackage: string | null;
  statusMessage: string | null;
  onToggleApp: (packageName: string) => void;
  onReviewPermissions: () => void;
}

export function FocusProtectionCard({
  apps,
  permissionState,
  protectionActive,
  detectedAppPackage,
  statusMessage,
  onToggleApp,
  onReviewPermissions,
}: FocusProtectionCardProps) {
  const selectedCount = apps.filter((a) => a.selected).length;
  const availabilityLabel =
    permissionState.platform !== 'android'
      ? `Timer-Only Mode (${permissionState.platform.toUpperCase()} — Android UsageStats unavailable)`
      : permissionState.isExpoGo
        ? 'Expo Go Detected (Requires Expo Dev Build for UsageStats)'
        : permissionState.usageStatsGranted
          ? 'Android Usage Detection Ready (Non-blocking)'
          : 'Usage Access Permission Needed';

  return (
    <GlassCard style={styles.card}>
      <View style={styles.headerRow}>
        <Ionicons name="shield-checkmark-outline" size={20} color={THEME.colors.purpleGlow} />
        <Text style={styles.title}>B. Focus Protection</Text>
      </View>
      <Text style={styles.subtitle}>
        Selected distracting apps: {selectedCount} (saved on-device only). Essential calls &
        emergency communication are never blocked.
      </Text>

      <View style={styles.noticeBox}>
        <Ionicons name="information-circle-outline" size={16} color={THEME.colors.orange} />
        <Text style={styles.noticeText}>
          Protection Status: {protectionActive ? 'ACTIVE (Detection Only)' : 'INACTIVE'} •{' '}
          {availabilityLabel}. Hard OS-level app blocking is not claimed.
        </Text>
      </View>

      {statusMessage ? <Text style={styles.statusMsg}>{statusMessage}</Text> : null}
      {detectedAppPackage ? (
        <Text style={styles.detectedMsg}>
          Foreground distracting app detected: {detectedAppPackage}
        </Text>
      ) : null}

      <View style={styles.appList}>
        {apps.map((app) => (
          <Pressable
            key={app.packageName}
            onPress={() => onToggleApp(app.packageName)}
            style={[styles.appRow, app.selected && styles.appRowSelected]}
          >
            <View>
              <Text style={styles.appName}>{app.appName}</Text>
              <Text style={styles.appCategory}>
                {app.category.toUpperCase()} • {app.packageName}
              </Text>
            </View>
            <Ionicons
              name={app.selected ? 'checkbox' : 'square-outline'}
              size={20}
              color={app.selected ? THEME.colors.crimsonGlow : THEME.colors.textMuted}
            />
          </Pressable>
        ))}
      </View>

      <View style={styles.permRow}>
        <Text style={styles.permText}>
          Usage Access Permission:{' '}
          {permissionState.usageStatsGranted ? 'Granted' : 'Not Granted (Explained First)'}
        </Text>
      </View>

      <SecondaryButton title="Manage Permissions & Disclosure" onPress={onReviewPermissions} />
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 14 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  title: { fontFamily: FONT_FAMILIES.displayBold, fontSize: 16, color: THEME.colors.textPrimary },
  subtitle: { fontFamily: FONT_FAMILIES.body, fontSize: 13, color: THEME.colors.textSecondary, marginBottom: 10 },
  noticeBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: 'rgba(249, 115, 22, 0.12)',
    borderColor: 'rgba(249, 115, 22, 0.45)',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
  },
  noticeText: {
    flex: 1,
    fontFamily: FONT_FAMILIES.body,
    fontSize: 12,
    color: THEME.colors.textPrimary,
    lineHeight: 17,
  },
  statusMsg: {
    fontFamily: FONT_FAMILIES.bodyMedium,
    fontSize: 12,
    color: THEME.colors.orange,
    marginBottom: 8,
  },
  detectedMsg: {
    fontFamily: FONT_FAMILIES.bodySemiBold,
    fontSize: 12,
    color: THEME.colors.crimsonGlow,
    marginBottom: 8,
  },
  appList: { gap: 8, marginBottom: 12 },
  appRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: 'rgba(18, 15, 27, 0.65)',
  },
  appRowSelected: {
    borderColor: THEME.colors.crimsonBorder,
    backgroundColor: 'rgba(181, 9, 50, 0.16)',
  },
  appName: { fontFamily: FONT_FAMILIES.bodySemiBold, fontSize: 13, color: THEME.colors.textPrimary },
  appCategory: { fontFamily: FONT_FAMILIES.nav, fontSize: 10, color: THEME.colors.textMuted },
  permRow: { marginBottom: 10 },
  permText: { fontFamily: FONT_FAMILIES.body, fontSize: 12, color: THEME.colors.textSecondary },
});
