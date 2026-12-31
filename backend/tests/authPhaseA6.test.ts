import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import cookieParser from 'cookie-parser';
import express from 'express';

import profileRoutes from '../src/routes/profileRoutes';
import { registerFirebaseTokenVerifier } from '../src/services/firebaseAdminService';
import {
  completeStudentOnboarding,
  getStudentProfile,
  resetStudentProfileMemoryStoreForTests,
} from '../src/services/studentProfileService';
import { resetUsernameMemoryStoreForTests } from '../src/services/usernameService';

describe('Phase A6 — Student Registration & Profile System', () => {
  beforeEach(() => {
    resetStudentProfileMemoryStoreForTests();
    resetUsernameMemoryStoreForTests();
    registerFirebaseTokenVerifier({
      async verifyIdToken(token: string) {
        if (token === 'valid-student-token') {
          return {
            uid: 'firebase_uid_student_1',
            email: 'student1@obitoai.academy',
            emailVerified: true,
            name: 'Obito Student',
          };
        }
        throw new Error('Invalid token');
      },
    });
  });

  afterEach(() => {
    registerFirebaseTokenVerifier(null);
    resetStudentProfileMemoryStoreForTests();
    resetUsernameMemoryStoreForTests();
  });

  it('completes onboarding once per uid, integrates A5 username, and prevents duplicate profiles', async () => {
    const first = await completeStudentOnboarding('uid_a6_1', {
      fullName: 'Kakashi Hatake',
      classGrade: 'Grade 11',
      preferredLanguage: 'English',
      username: 'kakashi_sensei',
      favouriteSubjects: ['Physics', 'Mathematics'],
      learningGoals: ['Master concepts'],
    });

    assert.equal(first.uid, 'uid_a6_1');
    assert.equal(first.onboardingCompleted, true);
    assert.equal(first.normalizedUsername, 'kakashi_sensei');

    // Second onboarding call for same uid updates existing record without duplicating
    const second = await completeStudentOnboarding('uid_a6_1', {
      fullName: 'Kakashi Hatake Updated',
      classGrade: 'Grade 12',
      preferredLanguage: 'Japanese',
    });

    assert.equal(second.uid, 'uid_a6_1');
    assert.equal(second.profileCreatedAt, first.profileCreatedAt);
    assert.equal(second.classGrade, 'Grade 12');

    const fetched = await getStudentProfile('uid_a6_1');
    assert.equal(fetched?.fullName, 'Kakashi Hatake Updated');
  });

  it('enforces auth, validates fields, blocks forbidden profile mutations, and supports editing via HTTP', async () => {
    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use('/api/profile', profileRoutes);

    const server = app.listen(0);
    try {
      const addr = server.address();
      if (!addr || typeof addr === 'string') throw new Error('Failed to bind test server');
      const base = `http://127.0.0.1:${addr.port}/api/profile`;

      // Unauthorized access -> 401
      const unauthGet = await fetch(base);
      assert.equal(unauthGet.status, 401);

      const unauthPatch = await fetch(base, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName: 'Hacker' }),
      });
      assert.equal(unauthPatch.status, 401);

      // Incomplete onboarding initially
      const initialGet = await fetch(base, {
        headers: { Authorization: 'Bearer valid-student-token' },
      });
      assert.equal(initialGet.status, 200);
      const initialJson = (await initialGet.json()) as { onboardingCompleted: boolean };
      assert.equal(initialJson.onboardingCompleted, false);

      // Complete onboarding via POST /api/profile/onboarding
      const onboardRes = await fetch(`${base}/onboarding`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-student-token',
        },
        body: JSON.stringify({
          fullName: 'Rin Nohara',
          classGrade: 'Grade 10',
          preferredLanguage: 'English',
          username: 'rin_medical01',
        }),
      });
      assert.equal(onboardRes.status, 200);
      const onboardJson = (await onboardRes.json()) as {
        onboardingCompleted: boolean;
        nextRoute: string;
        studentProfile: { normalizedUsername: string };
      };
      assert.equal(onboardJson.onboardingCompleted, true);
      assert.equal(onboardJson.nextRoute, '/dashboard');
      assert.equal(onboardJson.studentProfile.normalizedUsername, 'rin_medical01');

      // Forbidden username mutation via PATCH /api/profile -> 400 strict validation error
      const forbiddenPatch = await fetch(base, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-student-token',
        },
        body: JSON.stringify({ username: 'hijack_admin' }),
      });
      assert.equal(forbiddenPatch.status, 400);

      // Valid profile edit -> 200
      const editRes = await fetch(base, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-student-token',
        },
        body: JSON.stringify({
          fullName: 'Rin Nohara',
          schoolName: 'Konoha Academy',
          country: 'India',
          photoURL: 'https://example.com/avatar.png',
        }),
      });
      assert.equal(editRes.status, 200);
      const editJson = (await editRes.json()) as {
        studentProfile: { schoolName: string; country: string; photoURL: string };
      };
      assert.equal(editJson.studentProfile.schoolName, 'Konoha Academy');
      assert.equal(editJson.studentProfile.country, 'India');
      assert.equal(editJson.studentProfile.photoURL, 'https://example.com/avatar.png');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
