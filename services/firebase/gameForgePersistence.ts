import { firebaseAuthService } from './authService';
import { firestoreService } from './firestoreService';
import type { GameAttemptRecord } from '@/services/game-forge/gameAnalyticsEngine';
import type { WhiteboardStroke } from '@/services/sharingan/visualTutorEngine';

export interface WhiteboardLessonDoc {
  id: string;
  uid?: string;
  title: string;
  strokes: WhiteboardStroke[];
  updatedAt?: string;
}

function getCurrentUid(): string | null {
  return firebaseAuthService.getCurrentUser()?.uid ?? null;
}

export const gameForgePersistence = {
  isAvailable(): boolean {
    return firestoreService.isReady() && Boolean(getCurrentUid());
  },

  async saveAttempt(record: GameAttemptRecord): Promise<boolean> {
    const uid = getCurrentUid();
    if (!uid || !firestoreService.isReady()) return false;
    try {
      return await firestoreService.setUserDoc('gameForgeAttempts', record.id, uid, {
        ...record,
      });
    } catch {
      return false;
    }
  },

  async listAttempts(maxItems = 50): Promise<GameAttemptRecord[]> {
    const uid = getCurrentUid();
    if (!uid || !firestoreService.isReady()) return [];
    try {
      return await firestoreService.listUserDocs<GameAttemptRecord>(
        'gameForgeAttempts',
        uid,
        maxItems
      );
    } catch {
      return [];
    }
  },

  async saveWhiteboardLesson(title: string, strokes: WhiteboardStroke[]): Promise<boolean> {
    const uid = getCurrentUid();
    if (!uid || !firestoreService.isReady()) return false;
    const docId = `wb-${uid}`;
    try {
      return await firestoreService.setUserDoc('whiteboardLessons', docId, uid, {
        id: docId,
        title,
        strokes,
      });
    } catch {
      return false;
    }
  },

  async loadWhiteboardLesson(): Promise<WhiteboardLessonDoc | null> {
    const uid = getCurrentUid();
    if (!uid || !firestoreService.isReady()) return null;
    try {
      return await firestoreService.getUserDoc<WhiteboardLessonDoc>(
        'whiteboardLessons',
        `wb-${uid}`
      );
    } catch {
      return null;
    }
  },
};
