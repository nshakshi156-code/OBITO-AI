import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const SESSION_TOKEN_KEY = 'obito_ai_session_token';

/**
 * Platform-aware token storage:
 * - Android/iOS: stores token in encrypted hardware-backed SecureStore.
 * - Web: relies on HttpOnly, SameSite cookies managed by the backend (never localStorage).
 */
export const tokenStorage = {
  async getToken(): Promise<string | null> {
    if (Platform.OS === 'web') {
      return null;
    }
    try {
      return await SecureStore.getItemAsync(SESSION_TOKEN_KEY);
    } catch {
      return null;
    }
  },

  async setToken(token: string): Promise<void> {
    if (Platform.OS === 'web') {
      return;
    }
    await SecureStore.setItemAsync(SESSION_TOKEN_KEY, token, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED,
    });
  },

  async clearToken(): Promise<void> {
    if (Platform.OS === 'web') {
      return;
    }
    try {
      await SecureStore.deleteItemAsync(SESSION_TOKEN_KEY);
    } catch {
      // Ignore cleanup errors if key does not exist
    }
  },
};
