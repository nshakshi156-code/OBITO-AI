import type { ILocalKeyValueStorage } from '@/services/storage/localKvStorage';

export interface CachedPayload<T> {
  data: T;
  cachedAt: string;
}

const CACHE_PREFIX = 'obito_cache_v1_';

/**
 * Modular offline content cache for reading previously loaded learning materials offline.
 */
export function createOfflineCacheService(storage: ILocalKeyValueStorage) {
  return {
    async save<T>(key: string, data: T): Promise<CachedPayload<T>> {
      const entry: CachedPayload<T> = {
        data,
        cachedAt: new Date().toISOString(),
      };
      await storage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(entry));
      return entry;
    },

    async load<T>(key: string): Promise<CachedPayload<T> | null> {
      try {
        const raw = await storage.getItem(`${CACHE_PREFIX}${key}`);
        if (!raw) return null;
        return JSON.parse(raw) as CachedPayload<T>;
      } catch {
        return null;
      }
    },

    async clear(key: string): Promise<void> {
      await storage.removeItem(`${CACHE_PREFIX}${key}`);
    },
  };
}
