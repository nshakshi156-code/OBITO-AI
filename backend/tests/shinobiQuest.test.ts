import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app';
import { practiceBank } from '../src/data/practiceBank';
import { pool } from '../src/database/pool';

function findBankAnswer(worldId: string, prompt: string): string {
  const match = practiceBank(worldId).find((c) => c.prompt === prompt);
  assert.ok(match, `Expected practiceBank('${worldId}') to contain prompt: ${prompt}`);
  return match.answer;
}

async function fetchNodePrompt(worldId: string, nodeId: string) {
  const wsRes = await fetch(`${baseUrl}/api/quest/workspace`);
  assert.equal(wsRes.status, 200);
  const ws = (await wsRes.json()) as {
    worlds: { id: string; nodes: { id: string; quizQuestion?: string; quizOptions?: string[] }[] }[];
  };
  const node = ws.worlds.find((w) => w.id === worldId)?.nodes.find((n) => n.id === nodeId);
  assert.ok(node?.quizQuestion, `Expected unlocked node ${nodeId} to expose a quizQuestion`);
  return { prompt: node.quizQuestion, options: node.quizOptions ?? [] };
}

let server: http.Server;
let baseUrl = '';

before(async () => {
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
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await pool.end();
});

describe('SHINOBI QUEST Phase 15 Backend Tests', () => {
  it('returns all 9 worlds, 8 quest types, and initial unlock state', async () => {
    const res = await fetch(`${baseUrl}/api/quest/workspace`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      worlds: { id: string; unlocked: boolean }[];
      quests: { category: string }[];
      progress: { worldsUnlocked: number };
    };
    assert.equal(body.worlds.length, 9);
    assert.equal(body.quests.length, 8);
    assert.equal(body.progress.worldsUnlocked, 1);
    assert.equal(body.worlds[0].unlocked, true);
    assert.equal(body.worlds[1].unlocked, false);
  });

  it('enforces sequential stage unlocking, validates knowledge checks, and prevents duplicate XP', async () => {
    // Locked node 2 rejected with 403
    const lockedRes = await fetch(`${baseUrl}/api/quest/nodes/academy-entrance-n2/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answer: 'Mathematics' }),
    });
    assert.equal(lockedRes.status, 403);

    // Wrong answer rejected with 400 and records difficult topic
    const n1Check = await fetchNodePrompt('academy-entrance', 'academy-entrance-n1');
    const n1Answer = findBankAnswer('academy-entrance', n1Check.prompt);
    const n1Wrong = n1Check.options.find((opt) => opt !== n1Answer) ?? '__wrong__';
    const wrongRes = await fetch(`${baseUrl}/api/quest/nodes/academy-entrance-n1/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answer: n1Wrong }),
    });
    assert.equal(wrongRes.status, 400);

    // Correct answer completes node 1 and awards XP
    const okRes = await fetch(`${baseUrl}/api/quest/nodes/academy-entrance-n1/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answer: n1Answer }),
    });
    assert.equal(okRes.status, 200);
    const okBody = (await okRes.json()) as { xpAwardedNow: number };
    assert.equal(okBody.xpAwardedNow, 60);

    // Replaying node 1 awards 0 duplicate XP (re-open stage to draw current check)
    const n1ReplayCheck = await fetchNodePrompt('academy-entrance', 'academy-entrance-n1');
    const n1ReplayAnswer = findBankAnswer('academy-entrance', n1ReplayCheck.prompt);
    const replayRes = await fetch(`${baseUrl}/api/quest/nodes/academy-entrance-n1/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answer: n1ReplayAnswer }),
    });
    const replayBody = (await replayRes.json()) as { xpAwardedNow: number };
    assert.equal(replayBody.xpAwardedNow, 0);
  });

  it('completes world path, clears Boss Challenge via Infinite Tsukuyomi, unlocks World 2, and claims Daily Quest once', async () => {
    // Complete n2 and n3 using live rotating practice bank prompts
    const n2Check = await fetchNodePrompt('academy-entrance', 'academy-entrance-n2');
    const n2Answer = findBankAnswer('academy-entrance', n2Check.prompt);
    const r2 = await fetch(`${baseUrl}/api/quest/nodes/academy-entrance-n2/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answer: n2Answer }),
    });
    assert.equal(r2.status, 200);

    const n3Check = await fetchNodePrompt('academy-entrance', 'academy-entrance-n3');
    const n3Answer = findBankAnswer('academy-entrance', n3Check.prompt);
    const r3 = await fetch(`${baseUrl}/api/quest/nodes/academy-entrance-n3/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answer: n3Answer }),
    });
    assert.equal(r3.status, 200);

    // Launch Boss Challenge
    const bossLaunch = await fetch(`${baseUrl}/api/quest/nodes/academy-entrance-boss/boss/launch`, {
      method: 'POST',
    });
    assert.equal(bossLaunch.status, 201);
    const launchBody = (await bossLaunch.json()) as {
      test: { id: string };
      questions: { id: string; prompt: string }[];
    };

    // Submit Tsukuyomi boss trial with verified answers from the rotating bank
    const bossAnswers: Record<string, string> = {};
    for (const q of launchBody.questions) {
      bossAnswers[q.id] = findBankAnswer('academy-entrance', q.prompt);
    }
    const submitRes = await fetch(`${baseUrl}/api/tsukuyomi/tests/${launchBody.test.id}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        answers: bossAnswers,
        elapsedSeconds: 45,
      }),
    });
    assert.equal(submitRes.status, 200);

    // Verify Boss Challenge -> unlocks Knowledge Forest + kamui-cloak
    const verifyRes = await fetch(`${baseUrl}/api/quest/nodes/academy-entrance-boss/boss/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ testId: launchBody.test.id }),
    });
    assert.equal(verifyRes.status, 200);
    const verifyBody = (await verifyRes.json()) as { unlockedNextWorld: string | null };
    assert.equal(verifyBody.unlockedNextWorld, 'Knowledge Forest');

    // Claim Daily Quest once, reject duplicate claim
    const claim1 = await fetch(`${baseUrl}/api/quest/quests/q-daily/claim`, { method: 'POST' });
    assert.equal(claim1.status, 200);
    const claim2 = await fetch(`${baseUrl}/api/quest/quests/q-daily/claim`, { method: 'POST' });
    assert.equal(claim2.status, 409);

    // Equip unlocked kamui-cloak
    const equipRes = await fetch(`${baseUrl}/api/quest/gear/equip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId: 'kamui-cloak' }),
    });
    assert.equal(equipRes.status, 200);
  });
});
