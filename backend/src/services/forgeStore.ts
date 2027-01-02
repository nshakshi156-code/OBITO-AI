import { getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { createHash, randomUUID } from 'node:crypto';
import * as fs from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { gzipSync, gunzipSync } from 'node:zlib';
import { getFirebaseAdminStatus } from './firebaseAdminService';

const key = (s: string) => createHash('sha256').update(s).digest('hex');
const missing = (err: unknown) => (err as NodeJS.ErrnoException)?.code === 'ENOENT';

export function forgeStore<T extends { id: string; userId: string; createdAt: string }>(
  uid: string, kind: 'documents' | 'games'
) {
  if (!uid) throw new Error('Missing Game Forge owner.');
  const testing = !!process.env.NODE_TEST_CONTEXT;
  const cloud = !testing && getFirebaseAdminStatus().configured && getApps().length
    ? getFirestore().collection('forgeOwners').doc(key(uid)).collection(kind) : null;
  if (!cloud && process.env.NODE_ENV === 'production') throw new Error('Game Forge storage unavailable.');
  const root = testing ? join(tmpdir(), 'obito-tests-' + process.pid) : process.env.FORGE_DATA_DIR || '.forge-data';
  const dir = join(root, key(uid), kind);
  const file = (id: string) => join(dir, key(id) + '.gz');
  const decode = (data: Buffer): T => {
    const row = JSON.parse(gunzipSync(data).toString()) as T;
    if (row.userId !== uid) throw new Error('Incorrect Game Forge owner.');
    return row;
  };
  return {
    async put(row: T) {
      if (row.userId !== uid || !row.id) throw new Error('Invalid ownership.');
      const payload = gzipSync(JSON.stringify(row));
      if (payload.length > 1000000) throw new Error('Split this material into smaller chapters.');
      if (cloud) await cloud.doc(key(row.id)).set({ payload });
      else {
        await fs.mkdir(dir, { recursive: true, mode: 0o700 });
        const temp = join(dir, randomUUID());
        await fs.writeFile(temp, payload, { mode: 0o600 });
        await fs.rename(temp, file(row.id));
      }
      return row;
    },
    async get(id: string) {
      if (cloud) {
        const snap = await cloud.doc(key(id)).get();
        return snap.exists ? decode(snap.get('payload')) : null;
      }
      try { return decode(await fs.readFile(file(id))); }
      catch (err) { if (missing(err)) return null; throw err; }
    },
    async list() {
      let rows: T[];
      if (cloud) rows = (await cloud.get()).docs.map(d => decode(d.get('payload')));
      else {
        const names = await fs.readdir(dir).catch(err => { if (missing(err)) return []; throw err; });
        rows = await Promise.all(names.filter(n => n.endsWith('.gz')).map(async n => decode(await fs.readFile(join(dir, n)))));
      }
      return rows.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    },
    async remove(id: string) {
      if (cloud) {
        const doc = cloud.doc(key(id));
        return cloud.firestore.runTransaction(async tx => {
          if (!(await tx.get(doc)).exists) return false;
          tx.delete(doc);
          return true;
        });
      }
      try { await fs.unlink(file(id)); return true; }
      catch (err) { if (missing(err)) return false; throw err; }
    },
  };
}
