import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';

/**
 * Replaceable local key-value storage interface.
 * Keeps offline persistence decoupled from PostgreSQL or Firebase.
 */
export interface ILocalKeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

const memoryFallback = new Map<string, string>();

function sanitizeKey(key: string): string {
  return key.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export const localKvStorage: ILocalKeyValueStorage = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          return window.localStorage.getItem(key);
        }
      } catch {
        // Fallback to memory in restricted environments
      }
      return memoryFallback.get(key) ?? null;
    }

    try {
      const dir = new Directory(Paths.document, 'obito-offline-kv');
      const file = new File(dir, `${sanitizeKey(key)}.json`);
      if (!file.exists) return null;
      return await file.text();
    } catch {
      return memoryFallback.get(key) ?? null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    memoryFallback.set(key, value);
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(key, value);
        }
      } catch {
        // Ignore quota errors in memory fallback mode
      }
      return;
    }

    const dir = new Directory(Paths.document, 'obito-offline-kv');
    if (!dir.exists) {
      dir.create();
    }
    const file = new File(dir, `${sanitizeKey(key)}.json`);
    file.create({ overwrite: true });
    file.write(value);
  },

  async removeItem(key: string): Promise<void> {
    memoryFallback.delete(key);
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.removeItem(key);
        }
      } catch {
        // Ignore
      }
      return;
    }

    try {
      const dir = new Directory(Paths.document, 'obito-offline-kv');
      const file = new File(dir, `${sanitizeKey(key)}.json`);
      if (file.exists) {
        file.delete();
      }
    } catch {
      // Ignore
    }
  },
};
