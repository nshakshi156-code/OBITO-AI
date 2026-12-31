import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { THEME } from '@/constants/theme';
import { useOfflineStore } from '@/stores/useOfflineStore';

/**
 * Displays live online/offline connectivity and queued synchronization status.
 * Renders compactly when offline, syncing, or when queued/failed items exist.
 */
export function OfflineStatusBanner() {
  const isOnline = useOfflineStore((s) => s.isOnline);
  const isSyncing = useOfflineStore((s) => s.isSyncing);
  const queue = useOfflineStore((s) => s.queue);
  const lastSyncError = useOfflineStore((s) => s.lastSyncError);
  const syncNow = useOfflineStore((s) => s.syncNow);
  const retryFailed = useOfflineStore((s) => s.retryFailed);

  const pendingCount = queue.filter((q) => q.status === 'pending' || q.status === 'syncing').length;
  const failedCount = queue.filter((q) => q.status === 'failed').length;

  if (isOnline && !isSyncing && pendingCount === 0 && failedCount === 0 && !lastSyncError) {
    return null;
  }

  const isError = failedCount > 0 || Boolean(lastSyncError);
  const iconName: keyof typeof Ionicons.glyphMap = !isOnline
    ? 'cloud-offline-outline'
    : isSyncing
      ? 'sync-outline'
      : isError
        ? 'warning-outline'
        : 'cloud-upload-outline';

  const statusText = !isOnline
    ? `Offline Mode • Progress saved locally${pendingCount > 0 ? ` (${pendingCount} queued)` : ''}`
    : isSyncing
      ? `Synchronizing ${pendingCount || queue.length} queued change(s)...`
      : isError
        ? lastSyncError || `${failedCount} change(s) failed to sync.`
        : `${pendingCount} queued change(s) ready to sync.`;

  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.banner,
        !isOnline ? styles.bannerOffline : isError ? styles.bannerError : styles.bannerSync,
      ]}
    >
      <View style={styles.left}>
        <Ionicons
          name={iconName}
          size={16}
          color={!isOnline ? THEME.colors.orangeGlow : isError ? THEME.colors.crimsonGlow : THEME.colors.purpleGlow}
        />
        <Text style={styles.text}>{statusText}</Text>
      </View>

      {isOnline && !isSyncing ? (
        <Pressable
          onPress={() => void (isError ? retryFailed() : syncNow())}
          style={styles.actionBtn}
          accessibilityRole="button"
          accessibilityLabel={isError ? 'Retry Sync' : 'Sync Now'}
        >
          <Text style={styles.actionText}>{isError ? 'Retry Sync' : 'Sync Now'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  bannerOffline: {
    backgroundColor: 'rgba(249, 115, 22, 0.14)',
    borderColor: THEME.colors.orangeBorder,
  },
  bannerSync: {
    backgroundColor: 'rgba(129, 43, 219, 0.16)',
    borderColor: THEME.colors.purpleBorder,
  },
  bannerError: {
    backgroundColor: 'rgba(181, 9, 50, 0.20)',
    borderColor: THEME.colors.crimsonBorder,
  },
  left: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  text: {
    flex: 1,
    fontFamily: 'Exo2_500Medium',
    fontSize: 12.5,
    color: THEME.colors.textPrimary,
  },
  actionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 14, 28, 0.9)',
    borderWidth: 1,
    borderColor: THEME.colors.holographicBorder,
  },
  actionText: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 11.5,
    color: THEME.colors.textPrimary,
  },
});
