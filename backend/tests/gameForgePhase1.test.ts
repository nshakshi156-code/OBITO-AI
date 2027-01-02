import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createGameForgeDocument,
  deleteGameForgeDocument,
  detectChapters,
  extractDocumentText,
  listGameForgeDocuments,
} from '../src/services/gameForgeService';

describe('SHINOBI GAME FORGE — PHASE 1', () => {
  it('detects chapters, headings, and key topics from study notes', () => {
    const sample = `
Chapter 1: Laws of Motion
Force equals mass times acceleration. Inertia resists changes in motion.
Momentum depends on mass and velocity in closed physics systems.

Chapter 2: Work and Energy
Kinetic energy depends on mass and velocity squared.
Potential energy stores gravitational work in elevated objects.
`;
    const chapters = detectChapters(sample);
    assert.equal(chapters.length, 2);
    assert.equal(chapters[0].title, 'Chapter 1: Laws of Motion');
    assert.ok(chapters[0].wordCount >= 10);
    assert.ok(chapters[0].topics.length >= 1);
    assert.equal(chapters[1].title, 'Chapter 2: Work and Energy');
  });

  it('extracts TXT files and rejects unsupported extensions', async () => {
    const res = await extractDocumentText('notes.txt', Buffer.from('Cell nucleus stores DNA.', 'utf8'));
    assert.equal(res.fileType, 'txt');
    assert.equal(res.text, 'Cell nucleus stores DNA.');

    await assert.rejects(
      () => extractDocumentText('image.exe', Buffer.from('bad')),
      /Unsupported file format/
    );
  });

  it('creates, lists, and deletes documents isolated by userId', async () => {
    const doc = await createGameForgeDocument({
      userId: 'user-a',
      title: 'Optics Notes',
      fileName: 'optics.txt',
      fileType: 'paste',
      byteSize: 64,
      rawText: 'Chapter 1: Reflection\nAngle of incidence equals angle of reflection.',
    });
    assert.equal((await listGameForgeDocuments('user-a')).length, 1);
    assert.equal((await listGameForgeDocuments('user-b')).length, 0);
    assert.equal(await deleteGameForgeDocument('user-b', doc.id), false);
    assert.equal(await deleteGameForgeDocument('user-a', doc.id), true);
    assert.equal((await listGameForgeDocuments('user-a')).length, 0);
  });
});
