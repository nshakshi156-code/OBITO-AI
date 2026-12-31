import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app';
import { pool } from '../src/database/pool';
import { registerFirebaseTokenVerifier } from '../src/services/firebaseAdminService';
import { FIREBASE_STORAGE_FOLDERS } from '../src/services/firebaseStorageService';

let server: http.Server;
let baseUrl = '';

before(async () => {
  registerFirebaseTokenVerifier({
    async verifyIdToken(idToken: string) {
      if (idToken === 'storageA.firebase.jwt') {
        return {
          uid: 'firebase-uid-storage-A',
          email: 'storage.a@obitoai.academy',
          emailVerified: true,
          name: 'Storage User A',
        };
      }
      if (idToken === 'storageB.firebase.jwt') {
        return {
          uid: 'firebase-uid-storage-B',
          email: 'storage.b@obitoai.academy',
          emailVerified: true,
          name: 'Storage User B',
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

describe('FIREBASE STAGE 4 STORAGE Tests', () => {
  let uploadedFileId = '';

  it('reports all 7 storage folders via /api/storage/firebase/status', async () => {
    const res = await fetch(`${baseUrl}/api/storage/firebase/status`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { folders: string[] };
    for (const folder of FIREBASE_STORAGE_FOLDERS) {
      assert.ok(body.folders.includes(folder), `Missing folder ${folder}`);
    }
  });

  it('rejects unauthenticated uploads and file listings with 401', async () => {
    const listRes = await fetch(`${baseUrl}/api/storage/firebase/files`);
    assert.equal(listRes.status, 401);

    const uploadRes = await fetch(`${baseUrl}/api/storage/firebase/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        folder: 'profile-images',
        originalName: 'avatar.png',
        mimeType: 'image/png',
        contentBase64: Buffer.from('test').toString('base64'),
      }),
    });
    assert.equal(uploadRes.status, 401);
  });

  it('validates MIME types and rejects unsupported file types with 400', async () => {
    const badRes = await fetch(`${baseUrl}/api/storage/firebase/upload`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer storageA.firebase.jwt',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        folder: 'profile-images',
        moduleKey: 'dashboard',
        originalName: 'malware.exe',
        mimeType: 'application/x-msdownload',
        contentBase64: Buffer.from('bad').toString('base64'),
      }),
    });
    assert.equal(badRes.status, 400);
  });

  it('uploads, deduplicates, syncs metadata to Firestore, and downloads owned files', async () => {
    const content = Buffer.from(`obito-stage4-scroll-${Date.now()}`, 'utf8').toString('base64');

    const uploadRes = await fetch(`${baseUrl}/api/storage/firebase/upload`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer storageA.firebase.jwt',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        folder: 'learning-materials',
        moduleKey: 'kamui-library',
        originalName: 'chakra-notes.txt',
        mimeType: 'text/plain',
        contentBase64: content,
      }),
    });
    assert.equal(uploadRes.status, 201);
    const uploadBody = (await uploadRes.json()) as {
      file: { id: string; storagePath: string; duplicate?: boolean };
    };
    uploadedFileId = uploadBody.file.id;
    assert.ok(uploadBody.file.storagePath.startsWith('learning-materials/'));

    // Duplicate upload should return 200 with duplicate: true and same id
    const dupRes = await fetch(`${baseUrl}/api/storage/firebase/upload`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer storageA.firebase.jwt',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        folder: 'learning-materials',
        moduleKey: 'kamui-library',
        originalName: 'chakra-notes.txt',
        mimeType: 'text/plain',
        contentBase64: content,
      }),
    });
    assert.equal(dupRes.status, 200);
    const dupBody = (await dupRes.json()) as { file: { id: string; duplicate?: boolean } };
    assert.equal(dupBody.file.id, uploadedFileId);
    assert.equal(dupBody.file.duplicate, true);

    // Verify metadata was synced to Firestore savedProjects collection
    const metaRes = await fetch(
      `${baseUrl}/api/central/firestore/savedProjects/file_${uploadedFileId}`,
      { headers: { Authorization: 'Bearer storageA.firebase.jwt' } }
    );
    assert.equal(metaRes.status, 200);

    // Download file
    const dlRes = await fetch(`${baseUrl}/api/storage/firebase/files/${uploadedFileId}/download`, {
      headers: { Authorization: 'Bearer storageA.firebase.jwt' },
    });
    assert.equal(dlRes.status, 200);
    const dlText = await dlRes.text();
    assert.ok(dlText.startsWith('obito-stage4-scroll-'));
  });

  it('enforces user isolation (403) and safely handles deleted files (404)', async () => {
    const crossDownload = await fetch(
      `${baseUrl}/api/storage/firebase/files/${uploadedFileId}/download`,
      { headers: { Authorization: 'Bearer storageB.firebase.jwt' } }
    );
    assert.equal(crossDownload.status, 403);

    const crossDelete = await fetch(`${baseUrl}/api/storage/firebase/files/${uploadedFileId}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer storageB.firebase.jwt' },
    });
    assert.equal(crossDelete.status, 403);

    // Owner deletes file
    const delRes = await fetch(`${baseUrl}/api/storage/firebase/files/${uploadedFileId}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer storageA.firebase.jwt' },
    });
    assert.equal(delRes.status, 200);

    // Subsequent download returns 404 safely
    const afterDeleteRes = await fetch(
      `${baseUrl}/api/storage/firebase/files/${uploadedFileId}/download`,
      { headers: { Authorization: 'Bearer storageA.firebase.jwt' } }
    );
    assert.equal(afterDeleteRes.status, 404);
  });
});
