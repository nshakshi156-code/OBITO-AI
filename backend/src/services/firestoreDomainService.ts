import {
  deleteOwnedFirestoreDoc,
  type FirestoreDocument,
  getOwnedFirestoreDoc,
  listOwnedFirestoreDocs,
  upsertOwnedFirestoreDoc,
} from './firestoreRepository';

const processedIdempotencyKeys = new Set<string>();

export async function withFirebaseRetry<T>(
  operation: () => Promise<T>,
  maxAttempts = 3,
  baseDelayMs = 40
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const isForbiddenOrValidation =
        msg.includes('forbidden') || msg.includes('invalid') || msg.includes('not found');
      if (isForbiddenOrValidation || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, baseDelayMs * attempt));
    }
  }
  throw lastError;
}

function checkIdempotency(uid: string, key?: string): boolean {
  if (!key) return false;
  const scoped = `${uid}:${key}`;
  if (processedIdempotencyKeys.has(scoped)) {
    return true;
  }
  processedIdempotencyKeys.add(scoped);
  if (processedIdempotencyKeys.size > 5000) {
    processedIdempotencyKeys.clear();
  }
  return false;
}

export const firestoreDomainService = {
  // 1. User Profiles
  getUserProfile(uid: string) {
    return withFirebaseRetry(() => getOwnedFirestoreDoc('userProfiles', uid, uid));
  },
  saveUserProfile(uid: string, data: Record<string, unknown>) {
    return withFirebaseRetry(() => upsertOwnedFirestoreDoc('userProfiles', uid, uid, data));
  },

  // 2. Learning Progress
  listLearningProgress(uid: string, limit = 20, offset = 0) {
    return withFirebaseRetry(() => listOwnedFirestoreDocs('learningProgress', uid, limit, offset));
  },
  saveLearningProgress(uid: string, docId: string, data: Record<string, unknown>) {
    return withFirebaseRetry(() => upsertOwnedFirestoreDoc('learningProgress', docId, uid, data));
  },

  // 3. Missions
  listMissions(uid: string, limit = 20, offset = 0) {
    return withFirebaseRetry(() => listOwnedFirestoreDocs('missions', uid, limit, offset));
  },
  saveMission(uid: string, missionId: string, data: Record<string, unknown>) {
    return withFirebaseRetry(() => upsertOwnedFirestoreDoc('missions', missionId, uid, data));
  },
  deleteMission(uid: string, missionId: string) {
    return withFirebaseRetry(() => deleteOwnedFirestoreDoc('missions', missionId, uid));
  },

  // 4. Exam Results (Server-validated only)
  listExamResults(uid: string, limit = 20, offset = 0) {
    return withFirebaseRetry(() => listOwnedFirestoreDocs('examResults', uid, limit, offset));
  },
  recordExamResult(
    uid: string,
    resultId: string,
    data: Record<string, unknown>,
    idempotencyKey?: string
  ): Promise<{ duplicate: boolean; doc: FirestoreDocument | null }> {
    if (checkIdempotency(uid, idempotencyKey)) {
      return Promise.resolve({ duplicate: true, doc: null });
    }
    return withFirebaseRetry(async () => ({
      duplicate: false,
      doc: await upsertOwnedFirestoreDoc('examResults', resultId, uid, data),
    }));
  },

  // 5. XP & Ranks (Server-validated only)
  getUserRank(uid: string) {
    return withFirebaseRetry(() => getOwnedFirestoreDoc('userRanks', uid, uid));
  },
  updateUserRank(uid: string, data: Record<string, unknown>) {
    return withFirebaseRetry(() => upsertOwnedFirestoreDoc('userRanks', uid, uid, data));
  },

  // 6. Achievements (Server-validated only)
  listAchievements(uid: string, limit = 50, offset = 0) {
    return withFirebaseRetry(() => listOwnedFirestoreDocs('achievements', uid, limit, offset));
  },
  grantAchievement(uid: string, achievementId: string, data: Record<string, unknown>) {
    return withFirebaseRetry(() =>
      upsertOwnedFirestoreDoc('achievements', achievementId, uid, data)
    );
  },

  // 7. Saved Projects
  listSavedProjects(uid: string, limit = 20, offset = 0) {
    return withFirebaseRetry(() => listOwnedFirestoreDocs('savedProjects', uid, limit, offset));
  },
  saveProject(uid: string, projectId: string, data: Record<string, unknown>) {
    return withFirebaseRetry(() => upsertOwnedFirestoreDoc('savedProjects', projectId, uid, data));
  },
  deleteProject(uid: string, projectId: string) {
    return withFirebaseRetry(() => deleteOwnedFirestoreDoc('savedProjects', projectId, uid));
  },

  // 8. Notifications
  listNotifications(uid: string, limit = 30, offset = 0) {
    return withFirebaseRetry(() => listOwnedFirestoreDocs('notifications', uid, limit, offset));
  },
  createNotification(uid: string, notificationId: string, data: Record<string, unknown>) {
    return withFirebaseRetry(() =>
      upsertOwnedFirestoreDoc('notifications', notificationId, uid, {
        ...data,
        read: false,
      })
    );
  },
  markNotificationRead(uid: string, notificationId: string) {
    return withFirebaseRetry(async () => {
      const existing = await getOwnedFirestoreDoc('notifications', notificationId, uid);
      if (!existing) return null;
      return upsertOwnedFirestoreDoc('notifications', notificationId, uid, {
        ...existing,
        read: true,
      });
    });
  },

  // 9. Community Posts
  listCommunityPosts(uid: string, limit = 20, offset = 0) {
    return withFirebaseRetry(() => listOwnedFirestoreDocs('communityPosts', uid, limit, offset));
  },
  createCommunityPost(uid: string, postId: string, data: Record<string, unknown>) {
    return withFirebaseRetry(() => upsertOwnedFirestoreDoc('communityPosts', postId, uid, data));
  },
  deleteCommunityPost(uid: string, postId: string) {
    return withFirebaseRetry(() => deleteOwnedFirestoreDoc('communityPosts', postId, uid));
  },

  // 10. User Settings
  getUserSettings(uid: string) {
    return withFirebaseRetry(() => getOwnedFirestoreDoc('userSettings', uid, uid));
  },
  saveUserSettings(uid: string, data: Record<string, unknown>) {
    return withFirebaseRetry(() => upsertOwnedFirestoreDoc('userSettings', uid, uid, data));
  },
};
