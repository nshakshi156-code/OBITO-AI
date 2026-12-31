import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app';
import { pool } from '../src/database/pool';
import { registerFirebaseTokenVerifier } from '../src/services/firebaseAdminService';
import { FIRESTORE_COLLECTIONS } from '../src/services/firestoreRepository';

let server: http.Server;
let baseUrl = '';

before(async () => {
  registerFirebaseTokenVerifier({
    async verifyIdToken(idToken: string) {
      if (idToken === 'userA.firebase.jwt') {
        return {
          uid: 'firebase-uid-shinobi-A',
          email: 'shinobi.a@obitoai.academy',
          emailVerified: true,
          name: 'Shinobi A',
        };
      }
      if (idToken === 'userB.firebase.jwt') {
        return {
          uid: 'firebase-uid-shinobi-B',
          email: 'shinobi.b@obitoai.academy',
          emailVerified: true,
          name: 'Shinobi B',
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

describe('FIREBASE STAGE 3 CLOUD FIRESTORE Tests', () => {
  it('reports all 13 Firestore collections via /api/central/firestore/status', async () => {
    const res = await fetch(`${baseUrl}/api/central/firestore/status`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      collectionsCount: number;
      collections: string[];
    };
    assert.equal(body.collectionsCount, 13);
    for (const col of FIRESTORE_COLLECTIONS) {
      assert.ok(body.collections.includes(col), `Missing collection ${col}`);
    }
  });

  it('rejects unauthenticated requests to /api/central/firestore/missions with 401', async () => {
    const res = await fetch(`${baseUrl}/api/central/firestore/missions`);
    assert.equal(res.status, 401);
  });

  it('supports CRUD and pagination for owned documents in missions and learningProgress', async () => {
    // Create 2 missions for User A
    const put1 = await fetch(`${baseUrl}/api/central/firestore/missions/mission-1`, {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer userA.firebase.jwt',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Master Quadratic Equations', status: 'pending' }),
    });
    assert.equal(put1.status, 200);

    const put2 = await fetch(`${baseUrl}/api/central/firestore/missions/mission-2`, {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer userA.firebase.jwt',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Revise Chemical Bonding', status: 'completed' }),
    });
    assert.equal(put2.status, 200);

    // Create learningProgress doc for User A
    const progPut = await fetch(`${baseUrl}/api/central/firestore/learningProgress/prog-math`, {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer userA.firebase.jwt',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ subject: 'Mathematics', masteryPercent: 80 }),
    });
    assert.equal(progPut.status, 200);

    // Read single doc
    const getOne = await fetch(`${baseUrl}/api/central/firestore/missions/mission-1`, {
      headers: { Authorization: 'Bearer userA.firebase.jwt' },
    });
    assert.equal(getOne.status, 200);

    // Paginated list: limit=1&offset=0
    const listPage1 = await fetch(`${baseUrl}/api/central/firestore/missions?limit=1&offset=0`, {
      headers: { Authorization: 'Bearer userA.firebase.jwt' },
    });
    assert.equal(listPage1.status, 200);
    const page1Body = (await listPage1.json()) as {
      docs: Array<{ id: string }>;
    };
    assert.equal(page1Body.docs.length, 1);

    // Paginated list: limit=1&offset=1
    const listPage2 = await fetch(`${baseUrl}/api/central/firestore/missions?limit=1&offset=1`, {
      headers: { Authorization: 'Bearer userA.firebase.jwt' },
    });
    assert.equal(listPage2.status, 200);
    const page2Body = (await listPage2.json()) as {
      docs: Array<{ id: string }>;
    };
    assert.equal(page2Body.docs.length, 1);
    assert.notEqual(page2Body.docs[0].id, page1Body.docs[0].id);

    // Delete mission-2
    const delRes = await fetch(`${baseUrl}/api/central/firestore/missions/mission-2`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer userA.firebase.jwt' },
    });
    assert.equal(delRes.status, 200);
  });

  it('blocks cross-user read, overwrite, and delete with 403', async () => {
    const readOther = await fetch(`${baseUrl}/api/central/firestore/missions/mission-1`, {
      headers: { Authorization: 'Bearer userB.firebase.jwt' },
    });
    assert.equal(readOther.status, 403);

    const overwriteOther = await fetch(`${baseUrl}/api/central/firestore/missions/mission-1`, {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer userB.firebase.jwt',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Tampered Mission' }),
    });
    assert.equal(overwriteOther.status, 403);

    const deleteOther = await fetch(`${baseUrl}/api/central/firestore/missions/mission-1`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer userB.firebase.jwt' },
    });
    assert.equal(deleteOther.status, 403);
  });

  it('blocks direct client writes to protected collections (userRanks, examResults, achievements) with 403', async () => {
    for (const protectedCol of ['userRanks', 'examResults', 'achievements']) {
      const res = await fetch(`${baseUrl}/api/central/firestore/${protectedCol}/fake-doc`, {
        method: 'PUT',
        headers: {
          Authorization: 'Bearer userA.firebase.jwt',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ xp: 999999, score: 100 }),
      });
      assert.equal(res.status, 403, `Expected 403 for protected collection ${protectedCol}`);
    }
  });
});
