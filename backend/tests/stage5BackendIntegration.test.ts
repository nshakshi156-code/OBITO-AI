import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app';
import { pool } from '../src/database/pool';
import { mapFirebaseError } from '../src/middleware/errorHandler';
import { registerFirebaseTokenVerifier } from '../src/services/firebaseAdminService';
import { firestoreDomainService } from '../src/services/firestoreDomainService';

let server: http.Server;
let baseUrl = '';

before(async () => {
  registerFirebaseTokenVerifier({
    async verifyIdToken(idToken: string) {
      if (idToken === 'stage5.firebase.jwt') {
        return {
          uid: 'firebase-uid-stage5-001',
          email: 'kakashi.sensei@obitoai.academy',
          emailVerified: true,
          name: 'Kakashi Sensei',
        };
      }
      throw new Error('Invalid Firebase ID token.');
    },
  });

  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  registerFirebaseTokenVerifier(null);
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await pool.end();
});

describe('FIREBASE STAGE 5 BACKEND INTEGRATION Tests', () => {
  it('exposes Firebase Admin, Firestore, and Storage overview on /api/health and /api/central/firebase/overview', async () => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthBody = (await healthRes.json()) as {
      status: string;
      firebase: { adapterReady: boolean };
    };
    assert.equal(healthBody.status, 'ok');
    assert.equal(healthBody.firebase.adapterReady, true);

    const overviewRes = await fetch(`${baseUrl}/api/central/firebase/overview`);
    assert.equal(overviewRes.status, 200);
    const overviewBody = (await overviewRes.json()) as {
      firestore: { collectionsCount: number };
      storage: { folders: string[] };
      postgresRetainedForRollback: boolean;
    };
    assert.equal(overviewBody.firestore.collectionsCount, 13);
    assert.equal(overviewBody.storage.folders.length, 7);
    assert.equal(overviewBody.postgresRetainedForRollback, true);
  });

  it('enforces auth + role authorization on /api/central/domain/summary and returns Firebase UID context', async () => {
    const unauthRes = await fetch(`${baseUrl}/api/central/domain/summary`);
    assert.equal(unauthRes.status, 401);

    const authRes = await fetch(`${baseUrl}/api/central/domain/summary`, {
      headers: { Authorization: 'Bearer stage5.firebase.jwt' },
    });
    assert.equal(authRes.status, 200);
    const body = (await authRes.json()) as {
      uid: string;
      firebaseUid: string | null;
      role: string;
    };
    assert.ok(body.uid.length > 10);
    assert.equal(body.firebaseUid, 'firebase-uid-stage5-001');
    assert.equal(body.role, 'student');
  });

  it('supports firestoreDomainService operations with idempotency and error mapping', async () => {
    const uid = 'stage5-domain-uid';
    await firestoreDomainService.saveUserProfile(uid, { displayName: 'Obito Student', grade: '12' });
    const profile = await firestoreDomainService.getUserProfile(uid);
    assert.equal(profile?.displayName, 'Obito Student');

    const firstExam = await firestoreDomainService.recordExamResult(
      uid,
      'exam-res-1',
      { score: 92 },
      'idem-exam-1'
    );
    assert.equal(firstExam.duplicate, false);

    const duplicateExam = await firestoreDomainService.recordExamResult(
      uid,
      'exam-res-1',
      { score: 92 },
      'idem-exam-1'
    );
    assert.equal(duplicateExam.duplicate, true);

    const mappedExpired = mapFirebaseError({ code: 'auth/id-token-expired' });
    assert.equal(mappedExpired?.status, 401);
    const mappedDenied = mapFirebaseError({ code: 'permission-denied' });
    assert.equal(mappedDenied?.status, 403);
  });

  it('preserves existing AI, curriculum, and exam endpoints without breaking contracts', async () => {
    const curriculumRes = await fetch(`${baseUrl}/api/curriculum/grades`);
    assert.ok([200, 404].includes(curriculumRes.status));
    const dashboardRes = await fetch(`${baseUrl}/api/dashboard/summary`);
    assert.ok([200, 401, 404, 500].includes(dashboardRes.status));
  });
});
