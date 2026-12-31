import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { validateStorageUpload } from '../../services/firebase/storageService';

describe('Student Profile Photo & Storage Validation', () => {
  it('accepts JPG, JPEG, PNG, and WEBP profile images up to 5 MB', () => {
    for (const mime of ['image/jpeg', 'image/png', 'image/webp']) {
      const res = validateStorageUpload('profile-images', mime, 512 * 1024);
      assert.equal(res.valid, true, `Expected ${mime} to be accepted`);
    }
  });

  it('rejects unsupported file types and oversized profile images (> 5 MB)', () => {
    const pdfRes = validateStorageUpload('profile-images', 'application/pdf', 100 * 1024);
    assert.equal(pdfRes.valid, false);

    const gifRes = validateStorageUpload('profile-images', 'image/gif', 100 * 1024);
    assert.equal(gifRes.valid, false);

    const oversized = validateStorageUpload('profile-images', 'image/png', 6 * 1024 * 1024);
    assert.equal(oversized.valid, false);

    const empty = validateStorageUpload('profile-images', 'image/jpeg', 0);
    assert.equal(empty.valid, false);
  });
});
