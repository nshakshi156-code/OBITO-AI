import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';

import type { LibraryResource } from '@/services/api/libraryService';

const webOfflineCache = new Map<string, LibraryResource>();

/**
 * Saves an openly licensed OER resource locally for offline reading.
 * Rejects any resource where downloadPermitted is false.
 */
export const offlineLibraryStorage = {
  async saveResourceOffline(resource: LibraryResource): Promise<{ bytes: number }> {
    if (!resource.downloadPermitted) {
      throw new Error('This resource cannot be downloaded due to publisher/copyright licensing.');
    }

    const serialized = JSON.stringify(resource);

    if (Platform.OS === 'web') {
      webOfflineCache.set(resource.id, resource);
      return { bytes: serialized.length };
    }

    const dir = new Directory(Paths.document, 'kamui-offline');
    if (!dir.exists) {
      dir.create();
    }
    const file = new File(dir, `${resource.id}.json`);
    file.create({ overwrite: true });
    file.write(serialized);
    return { bytes: serialized.length };
  },

  async removeOfflineResource(resourceId: string): Promise<void> {
    if (Platform.OS === 'web') {
      webOfflineCache.delete(resourceId);
      return;
    }
    const dir = new Directory(Paths.document, 'kamui-offline');
    const file = new File(dir, `${resourceId}.json`);
    if (file.exists) {
      file.delete();
    }
  },

  async getOfflineResource(resourceId: string): Promise<LibraryResource | null> {
    if (Platform.OS === 'web') {
      return webOfflineCache.get(resourceId) ?? null;
    }
    try {
      const dir = new Directory(Paths.document, 'kamui-offline');
      const file = new File(dir, `${resourceId}.json`);
      if (!file.exists) return null;
      const content = await file.text();
      return JSON.parse(content) as LibraryResource;
    } catch {
      return null;
    }
  },
};
