import { randomUUID } from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminStatus } from '../src/services/firebaseAdminService';

async function check() {
  const status = getFirebaseAdminStatus();
  if (!status.configured || !status.adapterReady) throw new Error('ADMIN_NOT_READY');
  if (status.projectId !== 'obito-ai--the-shinobi-academy' ||
      process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error('WRONG_TARGET');
  }
  const id = 'probe-' + randomUUID();
  // Check the same user lookup permission needed for revocation checks.
  await getAuth().getUser(id).catch((err: {code?: string}) => {
    if (err.code !== 'auth/user-not-found') throw err;
  });
  console.log('Firebase Auth lookup passed');
  const ref = getFirestore().collection('_obitoDiagnostics').doc(id);
  const marker = randomUUID();
  const created = await ref.create({ marker });
  try {
    const saved = await ref.get();
    if (saved.get('marker') !== marker) throw new Error('READ_BACK_FAILED');
  } finally {
    await ref.delete({ lastUpdateTime: created.writeTime });
  }
  console.log('Firestore create, read and cleanup passed');
}

check().catch((error: unknown) => {
  const code = (error as {code?: unknown})?.code;
  const reason = error instanceof Error &&
    ['ADMIN_NOT_READY', 'WRONG_TARGET', 'READ_BACK_FAILED'].includes(error.message)
    ? error.message : String(code ?? 'CHECK_CREDENTIALS');
  console.error('Firebase check failed:', reason);
  process.exitCode = 1;
});
