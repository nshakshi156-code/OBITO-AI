import { randomUUID } from 'node:crypto';
import { getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminStatus } from '../src/services/firebaseAdminService';

let stage = 'CONFIG';

function safeReason(error: unknown): string {
  // OAuth errors can include credentials, request headers or response bodies.
  // Only print known labels and numeric status codes.
  const err = error as { code?: unknown; message?: unknown; response?: {status?: unknown} };
  const message = typeof err?.message === 'string' ? err.message : '';
  if (['ADMIN_NOT_READY', 'WRONG_TARGET', 'READ_BACK_FAILED'].includes(message)) return message;
  if (/iam\.serviceAccounts\.getAccessToken/i.test(message)) return 'IAM_TOKEN_DENIED';
  if (/invalid_grant/i.test(message)) return 'LOGIN_EXPIRED_OR_REVOKED';
  if (/SERVICE_DISABLED/i.test(message)) return 'API_DISABLED';
  const code = err?.response?.status ?? err?.code;
  if (typeof code === 'number') return String(code);
  if (typeof code === 'string' && [
    'app/invalid-credential', 'auth/insufficient-permission', 'auth/invalid-credential',
    'auth/internal-error', 'ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'ECONNREFUSED',
    'PERMISSION_DENIED', 'UNAUTHENTICATED', 'UNAVAILABLE',
  ].includes(code)) return code;
  return 'CHECK_CREDENTIALS_OR_NETWORK';
}

async function check() {
  const status = getFirebaseAdminStatus();
  if (!status.configured || !status.adapterReady) throw new Error('ADMIN_NOT_READY');
  if (status.projectId !== 'obito-ai--the-shinobi-academy' ||
      process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error('WRONG_TARGET');
  }
  stage = 'TOKEN';
  const credential = getApp().options.credential;
  if (!credential) throw new Error('ADMIN_NOT_READY');
  await credential.getAccessToken();
  console.log('Firebase Admin token acquired');

  stage = 'AUTH_LOOKUP';
  const id = 'probe-' + randomUUID();
  // Check the same user lookup permission needed for revocation checks.
  await getAuth().getUser(id).catch((err: {code?: string}) => {
    if (err.code !== 'auth/user-not-found') throw err;
  });
  console.log('Firebase Auth lookup passed');
  stage = 'FIRESTORE_CREATE';
  const ref = getFirestore().collection('_obitoDiagnostics').doc(id);
  const marker = randomUUID();
  const created = await ref.create({ marker });
  try {
    stage = 'FIRESTORE_READ';
    const saved = await ref.get();
    if (saved.get('marker') !== marker) throw new Error('READ_BACK_FAILED');
  } finally {
    try {
      await ref.delete({ lastUpdateTime: created.writeTime });
    } catch (error) {
      stage = 'FIRESTORE_CLEANUP';
      console.error('Check for leftover diagnostic document: _obitoDiagnostics/' + id);
      throw error;
    }
  }
  console.log('Firestore create, read and cleanup passed');
}

check().catch((error: unknown) => {
  console.error('Firebase check failed:', stage, safeReason(error));
  process.exitCode = 1;
});
