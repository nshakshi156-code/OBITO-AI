import { localKvStorage } from '@/services/storage/localKvStorage';
import { createOfflineCacheService } from './offlineCacheService';
import { createOfflineSyncService } from './offlineSyncService';

export const offlineCacheService = createOfflineCacheService(localKvStorage);
export const offlineSyncService = createOfflineSyncService(localKvStorage);
