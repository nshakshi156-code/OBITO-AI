import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createBattleRoom,
  joinBattleRoom,
  rematchBattleRoom,
  startBattleRoom,
  submitBattleAnswer,
  toPublicBattleView,
} from '../src/services/gameForgeBattleService';

const SAMPLE_QS = [
  {
    id: 'q-1',
    type: 'mcq' as const,
    prompt: 'What is the SI unit of force?',
    options: ['Newton', 'Joule', 'Watt'],
    answer: 'Newton',
    explanation: 'Force is measured in Newtons (N).',
    sourceChapter: 'Chapter 1: Force',
  },
];

describe('SHINOBI GAME FORGE — PHASE 6 MULTIPLAYER BATTLES', () => {
  it('creates a 1v1 room, enforces maxPlayers=2, and hides private userIds', () => {
    const room = createBattleRoom({
      hostUserId: 'host-1',
      hostDisplayName: 'Kakashi',
      mode: '1v1',
      title: 'Force Duel',
      documentId: 'doc-1',
      questions: SAMPLE_QS,
    });
    assert.equal(room.code.length, 6);
    joinBattleRoom({ roomCode: room.code, userId: 'guest-2', displayName: 'Obito' });
    assert.throws(
      () => joinBattleRoom({ roomCode: room.code, userId: 'extra-3', displayName: 'Rin' }),
      /full/
    );

    const view = toPublicBattleView(room, 'guest-2');
    assert.equal(view.players.length, 2);
    assert.equal('userId' in view.players[0], false);
    assert.throws(() => toPublicBattleView(room, 'outsider-9'), /Access denied/);
  });

  it('prevents duplicate answers, tracks scores, auto-finishes, and supports rematch', () => {
    const room = createBattleRoom({
      hostUserId: 'host-a',
      hostDisplayName: 'Host',
      mode: '1v1',
      title: 'Unit Duel',
      documentId: 'doc-2',
      questions: SAMPLE_QS,
    });
    assert.throws(() => startBattleRoom(room.code, 'other'), /Only the room host/);
    startBattleRoom(room.code, 'host-a');

    const res = submitBattleAnswer({
      roomCode: room.code,
      userId: 'host-a',
      questionId: 'q-1',
      answer: 'newton',
    });
    assert.equal(res.isCorrect, true);
    assert.equal(res.score, 20);
    assert.equal(room.status, 'finished');

    assert.throws(
      () =>
        submitBattleAnswer({
          roomCode: room.code,
          userId: 'host-a',
          questionId: 'q-1',
          answer: 'newton',
        }),
      /Duplicate/
    );

    rematchBattleRoom(room.code, 'host-a');
    assert.equal(room.status, 'active');
    assert.equal(room.players[0].score, 0);
  });
});
