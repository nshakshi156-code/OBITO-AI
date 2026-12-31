import * as ImagePicker from 'expo-image-picker';
import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';

import { getFirebaseAuthInstance, getFirebaseStorageInstance } from './client';
import { validateStorageUpload } from './storageService';

export interface PickedProfileImage {
  uri: string;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
}

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_PROFILE_IMAGE_BYTES = 5 * 1024 * 1024;

export function normalizeImageMimeType(rawMime?: string | null, fileName?: string | null): string {
  const lowerMime = (rawMime || '').toLowerCase().trim();
  if (lowerMime === 'image/jpg') return 'image/jpeg';
  if (ALLOWED_IMAGE_MIMES.has(lowerMime)) return lowerMime;

  const lowerName = (fileName || '').toLowerCase();
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.webp')) return 'image/webp';
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';
  return lowerMime || 'application/octet-stream';
}

export function validateProfileImageCandidate(params: {
  mimeType: string;
  sizeBytes: number;
}): { valid: boolean; normalizedMime: string; error?: string } {
  const normalizedMime = normalizeImageMimeType(params.mimeType);
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(normalizedMime)) {
    return {
      valid: false,
      normalizedMime,
      error: 'Only JPG, JPEG, PNG, and WEBP profile photos are supported.',
    };
  }
  if (params.sizeBytes <= 0 || params.sizeBytes > MAX_PROFILE_IMAGE_BYTES) {
    return {
      valid: false,
      normalizedMime,
      error: 'Profile photo must be between 1 byte and 5 MB.',
    };
  }
  const storageCheck = validateStorageUpload('profile-images', normalizedMime, params.sizeBytes);
  if (!storageCheck.valid) {
    return { valid: false, normalizedMime, error: storageCheck.error };
  }
  return { valid: true, normalizedMime };
}

export async function pickProfileImage(): Promise<PickedProfileImage | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Gallery/media permission is required to choose a profile photo.');
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.85,
  });

  if (result.canceled || !result.assets?.length) {
    return null;
  }

  const asset = result.assets[0];
  const fileName = asset.fileName || 'profile-image.jpg';
  const normalizedMime = normalizeImageMimeType(asset.mimeType, fileName);
  const sizeBytes = typeof asset.fileSize === 'number' && asset.fileSize > 0 ? asset.fileSize : 1024;

  const check = validateProfileImageCandidate({ mimeType: normalizedMime, sizeBytes });
  if (!check.valid) {
    throw new Error(check.error || 'Invalid image selected.');
  }

  return {
    uri: asset.uri,
    mimeType: check.normalizedMime,
    fileName,
    sizeBytes,
  };
}

export async function uploadProfilePhotoToFirebaseStorage(params: {
  uid?: string;
  uri: string;
  mimeType: string;
  onProgress?: (percent: number) => void;
}): Promise<string> {
  const storage = getFirebaseStorageInstance();
  const auth = getFirebaseAuthInstance();
  const resolvedUid = auth?.currentUser?.uid || params.uid;

  if (!storage || !resolvedUid) {
    throw new Error('Firebase Storage is not initialized or user is not signed in.');
  }

  const response = await fetch(params.uri);
  const blob = await response.blob();
  const check = validateProfileImageCandidate({
    mimeType: params.mimeType || blob.type,
    sizeBytes: blob.size,
  });
  if (!check.valid) {
    throw new Error(check.error || 'Invalid profile image.');
  }

  const storagePath = `profile-images/${resolvedUid}/profile-image`;
  const storageRef = ref(storage, storagePath);
  const task = uploadBytesResumable(storageRef, blob, {
    contentType: check.normalizedMime,
    customMetadata: {
      uid: resolvedUid,
      purpose: 'student-profile-photo',
    },
  });

  return new Promise<string>((resolve, reject) => {
    task.on(
      'state_changed',
      (snapshot) => {
        const pct = snapshot.totalBytes
          ? Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
          : 0;
        params.onProgress?.(pct);
      },
      (error) => reject(error instanceof Error ? error : new Error('Failed to upload profile photo.')),
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Unable to retrieve profile photo URL.'));
        }
      }
    );
  });
}

export async function deleteProfilePhotoFromStorage(uid?: string): Promise<void> {
  const storage = getFirebaseStorageInstance();
  const auth = getFirebaseAuthInstance();
  const resolvedUid = auth?.currentUser?.uid || uid;
  if (!storage || !resolvedUid) return;

  try {
    const storageRef = ref(storage, `profile-images/${resolvedUid}/profile-image`);
    await deleteObject(storageRef);
  } catch (err) {
    const code = typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : '';
    if (code !== 'storage/object-not-found') {
      throw err;
    }
  }
}
