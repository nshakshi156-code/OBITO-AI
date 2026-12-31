import assert from 'node:assert/strict';
import express from 'express';
import http from 'http';
import { describe, it } from 'node:test';

import { GeminiIntelligenceService } from '../src/services/geminiIntelligenceService';
import { createOwnerAuthMiddleware } from '../src/middleware/ownerAuthMiddleware';
import { createOwnerRouter } from '../src/routes/ownerRoutes';

const BASE_REQ = {
  taskId: 'hk-gem-101',
  agentId: 'bug-hunter' as const,
  problemDescription: 'Null pointer on empty upload',
};

async function startOwnerServer() {
  const middleware = createOwnerAuthMiddleware({
    allowlist: () => ['owner-uid-999'],
    verifyToken: async (token: string) => {
      if (token === 'valid-owner-token') return { uid: 'owner-uid-999' };
      if (token === 'valid-student-token') return { uid: 'student-uid-123' };
      return null;
    },
  });
  const app = express();
  app.use(express.json());
  app.use('/api/owner', createOwnerRouter(middleware));
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))),
  };
}

describe('SHINOBI AUTONOMOUS COMMAND — PHASE 16 GEMINI AI MIGRATION (MOCKED PROVIDER)', () => {
  it('fails safely with CONFIGURATION_ERROR when GEMINI_API_KEY or GEMINI_MODEL is missing', async () => {
    const noKey = new GeminiIntelligenceService({
      getConfig: () => ({ apiKey: '', model: 'configured-model', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', timeoutMs: 2000 }),
    });
    await assert.rejects(() => noKey.analyzeTask(BASE_REQ), /GEMINI_API_KEY/);
    assert.equal(noKey.getStatus().healthStatus, 'CONFIGURATION_ERROR');

    const noModel = new GeminiIntelligenceService({
      getConfig: () => ({ apiKey: 'dummy-key', model: '', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', timeoutMs: 2000 }),
    });
    await assert.rejects(() => noModel.analyzeTask(BASE_REQ), /GEMINI_MODEL/);
    assert.equal(noModel.getStatus().healthStatus, 'CONFIGURATION_ERROR');
  });

  it('sends API key via x-goog-api-key header (never URL), parses diagnosis, tracks usage, and has all 9 agent profiles', async () => {
    let seenUrl = '';
    let seenHeader = '';
    const svc = new GeminiIntelligenceService({
      getConfig: () => ({
        apiKey: 'secret-gemini-dummy-key',
        model: 'owner-selected-gemini-model',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
        timeoutMs: 2000,
      }),
      fetchImpl: async (url, init) => {
        seenUrl = url;
        const headers = init.headers as Record<string, string>;
        seenHeader = headers['x-goog-api-key'] ?? '';
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        problemSummary: 'Missing null guard on upload.',
                        suspectedCause: 'req.file is undefined.',
                        affectedComponents: ['backend/src/routes/gameForgeRoutes.ts'],
                        evidence: ['TypeError at line 32'],
                        confidence: 'high',
                        recommendedInvestigation: ['Check multer field'],
                        proposedSolution: 'Return 400 when req.file is absent.',
                        potentialRisks: ['Low'],
                        requiredTests: ['gameForgePhase1.test.ts'],
                        requiresOwnerApproval: false,
                      }),
                    },
                  ],
                },
              },
            ],
            usageMetadata: { promptTokenCount: 110, candidatesTokenCount: 65 },
          }),
          { status: 200 }
        );
      },
    });

    const out = await svc.analyzeTask(BASE_REQ);
    assert.equal(seenUrl.includes('secret-gemini-dummy-key'), false);
    assert.equal(seenHeader, 'secret-gemini-dummy-key');
    assert.equal(out.diagnosis.confidence, 'high');
    assert.equal(out.usage?.promptTokens, 110);
    assert.equal(svc.getStatus().healthStatus, 'AVAILABLE');
    assert.equal(svc.getUsageSummary().totalTokens, 175);
    assert.equal(JSON.stringify(svc.getRequestLog()).includes('secret-gemini-dummy-key'), false);
    assert.equal(svc.listProfiles().length, 9);
  });

  it('handles 401, 404 unsupported model, 429 rate limit, 503 outage, timeout, and malformed JSON cleanly', async () => {
    const makeSvc = (status: number, body: string) =>
      new GeminiIntelligenceService({
        getConfig: () => ({ apiKey: 'k', model: 'm', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', timeoutMs: 2000 }),
        fetchImpl: async () => new Response(body, { status }),
      });

    await assert.rejects(() => makeSvc(401, 'unauth').analyzeTask(BASE_REQ), /authentication failed/);
    await assert.rejects(() => makeSvc(404, 'missing').analyzeTask(BASE_REQ), /not found/);
    const rl = makeSvc(429, 'quota');
    await assert.rejects(() => rl.analyzeTask(BASE_REQ), /rate limit/);
    assert.equal(rl.getStatus().healthStatus, 'RATE_LIMITED');
    const down = makeSvc(503, 'down');
    await assert.rejects(() => down.analyzeTask(BASE_REQ), /503/);
    assert.equal(down.getStatus().healthStatus, 'UNAVAILABLE');
    const badJson = makeSvc(200, JSON.stringify({ candidates: [{ content: { parts: [{ text: 'not json' }] } }] }));
    await assert.rejects(() => badJson.analyzeTask(BASE_REQ), /non-JSON/);
    assert.equal(badJson.getStatus().healthStatus, 'INVALID_RESPONSE');

    const timedOut = new GeminiIntelligenceService({
      getConfig: () => ({ apiKey: 'k', model: 'm', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', timeoutMs: 1000 }),
      fetchImpl: async () => {
        const err = new Error('aborted');
        err.name = 'AbortError';
        throw err;
      },
    });
    await assert.rejects(() => timedOut.analyzeTask(BASE_REQ), /timed out/);
    assert.equal(timedOut.getStatus().healthStatus, 'TIMEOUT');
  });

  it('validates runtime config updates and enforces owner-only /api/owner/gemini/* routes', async () => {
    const svc = new GeminiIntelligenceService({
      getConfig: () => ({ apiKey: 'k', model: '', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', timeoutMs: 20000 }),
    });
    assert.throws(() => svc.updateConfig({ apiKey: 'blocked' }), /Unrecognized key|invalid/i);
    assert.equal(svc.updateConfig({ timeoutMs: 15000 }).timeoutMs, 15000);

    const srv = await startOwnerServer();
    try {
      const unauth = await fetch(`${srv.baseUrl}/api/owner/gemini/status`);
      assert.equal(unauth.status, 401);
      const student = await fetch(`${srv.baseUrl}/api/owner/gemini/usage`, {
        headers: { Authorization: 'Bearer valid-student-token' },
      });
      assert.equal(student.status, 403);

      for (const route of ['/gemini/status', '/gemini/models', '/gemini/usage', '/gemini/history', '/gemini/profiles']) {
        const res = await fetch(`${srv.baseUrl}/api/owner${route}`, {
          headers: { Authorization: 'Bearer valid-owner-token' },
        });
        assert.equal(res.status, 200, `Expected 200 for ${route}`);
      }

      const ov = await fetch(`${srv.baseUrl}/api/owner/command-centre/overview`, {
        headers: { Authorization: 'Bearer valid-owner-token' },
      });
      const ovBody = (await ov.json()) as { agents: Array<{ id: string }> };
      assert.ok(ovBody.agents.some((a) => a.id === 'gemini-ai'));
    } finally {
      await srv.close();
    }
  });
});
