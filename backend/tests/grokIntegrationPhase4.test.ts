import assert from 'node:assert/strict';
import express from 'express';
import http from 'http';
import { describe, it } from 'node:test';

import { createOwnerAuthMiddleware } from '../src/middleware/ownerAuthMiddleware';
import { createOwnerRouter } from '../src/routes/ownerRoutes';
import {
  GrokIntelligenceService,
} from '../src/services/grokIntelligenceService';

const BASE_REQ = {
  taskId: 'hk-101',
  agentId: 'bug-hunter' as const,
  problemDescription: 'Null pointer on empty notes upload',
};

async function startGrokTestServer() {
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
  const address = server.address() as { port: number };
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () => new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))),
  };
}

describe('SHINOBI AUTONOMOUS COMMAND — PHASE 4 GROK AI (MOCKED PROVIDER)', () => {
  it('fails safely when XAI_API_KEY or XAI_MODEL is missing', async () => {
    const noKey = new GrokIntelligenceService({
      getConfig: () => ({ apiKey: '', model: 'configured-model', baseUrl: 'https://api.x.ai/v1', timeoutMs: 2000 }),
    });
    await assert.rejects(() => noKey.analyzeTask(BASE_REQ), /XAI_API_KEY/);
    assert.equal(noKey.getStatus().configured, false);

    const noModel = new GrokIntelligenceService({
      getConfig: () => ({ apiKey: 'test-key-never-logged', model: '', baseUrl: 'https://api.x.ai/v1', timeoutMs: 2000 }),
    });
    await assert.rejects(() => noModel.analyzeTask(BASE_REQ), /XAI_MODEL/);
  });

  it('parses valid structured diagnosis, tracks usage, and never leaks API key in logs', async () => {
    const svc = new GrokIntelligenceService({
      getConfig: () => ({ apiKey: 'secret-xai-dummy-key', model: 'owner-selected-model', baseUrl: 'https://api.x.ai/v1', timeoutMs: 2000 }),
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    problemSummary: 'Missing null guard on file upload.',
                    suspectedCause: 'req.file is undefined when field is empty.',
                    technicalDiagnosis: 'Multer skips populating req.file on empty multipart submissions.',
                    affectedComponents: ['backend/src/routes/gameForgeRoutes.ts'],
                    evidence: ['gameForgeRoutes.ts:32'],
                    confidence: 'high',
                    recommendedInvestigation: ['Check multer field name'],
                    proposedSolution: 'Return 400 when req.file is absent.',
                    recommendedNextAction: 'Add guard and regression test on an isolated branch.',
                    potentialRisks: ['Low risk'],
                    requiredTests: ['gameForgePhase1.test.ts'],
                    requiresOwnerApproval: false,
                  }),
                },
              },
            ],
            usage: { prompt_tokens: 120, completion_tokens: 80 },
          }),
          { status: 200 }
        ),
    });

    const out = await svc.analyzeTask(BASE_REQ);
    assert.equal(out.diagnosis.confidence, 'high');
    assert.deepEqual(out.diagnosis.affectedComponents, ['backend/src/routes/gameForgeRoutes.ts']);
    assert.equal(out.usage?.promptTokens, 120);
    assert.equal(svc.getStatus().totalPromptTokens, 120);
    const usage = svc.getUsageSummary();
    assert.equal(usage.successCount, 1);
    assert.equal(usage.errorCount, 0);
    assert.equal(usage.totalTokens, 200);
    assert.equal(usage.byAgent['bug-hunter'].requests, 1);
    assert.equal(JSON.stringify(svc.getRequestLog()).includes('secret-xai-dummy-key'), false);
    assert.equal(svc.listProfiles().length, 8);
  });

  it('rejects invalid JSON, schema errors, invalid confidence, 401 auth errors, 429 rate limits, and 503 outages cleanly', async () => {
    const makeSvc = (status: number, body: string) =>
      new GrokIntelligenceService({
        getConfig: () => ({ apiKey: 'k', model: 'm', baseUrl: 'https://api.x.ai/v1', timeoutMs: 2000 }),
        fetchImpl: async () => new Response(body, { status }),
      });

    await assert.rejects(() => makeSvc(200, JSON.stringify({ choices: [{ message: { content: 'not json' } }] })).analyzeTask(BASE_REQ), /non-JSON/);
    await assert.rejects(
      () =>
        makeSvc(
          200,
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    problemSummary: 'Missing fields test',
                    confidence: 'super-certain',
                  }),
                },
              },
            ],
          })
        ).analyzeTask(BASE_REQ),
      /schema validation/
    );
    await assert.rejects(() => makeSvc(401, 'unauthorized').analyzeTask(BASE_REQ), /authentication failed/);
    await assert.rejects(() => makeSvc(429, 'rate limited').analyzeTask(BASE_REQ), /rate limit/);
    await assert.rejects(() => makeSvc(503, 'down').analyzeTask(BASE_REQ), /503/);
  });

  it('handles AbortError timeouts cleanly and records XAI_TIMEOUT', async () => {
    const svc = new GrokIntelligenceService({
      getConfig: () => ({ apiKey: 'k', model: 'm', baseUrl: 'https://api.x.ai/v1', timeoutMs: 1000 }),
      fetchImpl: async () => {
        const err = new Error('aborted');
        err.name = 'AbortError';
        throw err;
      },
    });
    await assert.rejects(() => svc.analyzeTask(BASE_REQ), /timed out/);
    assert.equal(svc.getStatus().lastErrorCode, 'XAI_TIMEOUT');
  });

  it('validates runtime config updates and rejects secret/unknown fields', () => {
    const svc = new GrokIntelligenceService({
      getConfig: () => ({ apiKey: 'k', model: '', baseUrl: 'https://api.x.ai/v1', timeoutMs: 20000 }),
    });
    assert.throws(() => svc.updateConfig({}), /at least one field/);
    assert.throws(() => svc.updateConfig({ apiKey: 'should-fail' }), /Unrecognized key|invalid/i);
    assert.throws(() => svc.updateConfig({ timeoutMs: 100 }), /1000ms/);
    assert.throws(() => svc.updateConfig({ model: 'bad model name!' }), /invalid characters/);

    const updated = svc.updateConfig({ model: 'owner-verified-model', timeoutMs: 15000 });
    assert.equal(updated.model, 'owner-verified-model');
    assert.equal(updated.timeoutMs, 15000);
    assert.equal(svc.getModelsInfo().source, 'owner-runtime-override');
  });

  it('enforces owner-only access on /api/owner/grok/* routes', async () => {
    const srv = await startGrokTestServer();
    try {
      const unauth = await fetch(`${srv.baseUrl}/api/owner/grok/status`);
      assert.equal(unauth.status, 401);

      const student = await fetch(`${srv.baseUrl}/api/owner/grok/usage`, {
        headers: { Authorization: 'Bearer valid-student-token' },
      });
      assert.equal(student.status, 403);

      for (const path of ['/grok/status', '/grok/models', '/grok/usage', '/grok/history']) {
        const res = await fetch(`${srv.baseUrl}/api/owner${path}`, {
          headers: { Authorization: 'Bearer valid-owner-token' },
        });
        assert.equal(res.status, 200, `Expected 200 for ${path}`);
      }

      const badCfg = await fetch(`${srv.baseUrl}/api/owner/grok/config`, {
        method: 'PUT',
        headers: {
          Authorization: 'Bearer valid-owner-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ apiKey: 'forbidden-field' }),
      });
      assert.equal(badCfg.status, 400);

      const goodCfg = await fetch(`${srv.baseUrl}/api/owner/grok/config`, {
        method: 'PUT',
        headers: {
          Authorization: 'Bearer valid-owner-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ timeoutMs: 25000 }),
      });
      assert.equal(goodCfg.status, 200);
      const body = (await goodCfg.json()) as { timeoutMs: number };
      assert.equal(body.timeoutMs, 25000);
    } finally {
      await srv.close();
    }
  });
});
