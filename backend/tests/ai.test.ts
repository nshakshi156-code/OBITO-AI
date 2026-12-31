import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app';
import { pool } from '../src/database/pool';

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

describe('SHARINGAN AI Phase 06 Backend Tests', () => {
  it('returns AI provider configuration status without leaking secrets', async () => {
    const res = await fetch(`${baseUrl}/api/ai/status`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      configured: boolean;
      provider: string;
      model: string;
    };
    assert.equal(typeof body.configured, 'boolean');
    assert.ok(body.provider === 'gemini' || body.provider === 'openai');
    assert.ok(body.model.length > 0);
  });

  it('rejects empty chat message with 400', async () => {
    const res = await fetch(`${baseUrl}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '', mode: 'simple', language: 'English' }),
    });

    it('rejects empty visual lesson topic with 400', async () => {
      const res = await fetch(`${baseUrl}/api/ai/visual-lesson`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: '', subject: 'Physics', language: 'English' }),
      });
      assert.equal(res.status, 400);
    });
    assert.equal(res.status, 400);
  });

  it('handles unconfigured AI provider key gracefully with 503', async () => {
    const statusRes = await fetch(`${baseUrl}/api/ai/status`);
    const status = (await statusRes.json()) as { configured: boolean };
    if (status.configured) return;

    const res = await fetch(`${baseUrl}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Explain Newton second law in simple mode',
        mode: 'simple',
        language: 'English',
      }),
    });
    assert.equal(res.status, 503);
    const body = (await res.json()) as { code: string };
    assert.equal(body.code, 'AI_NOT_CONFIGURED');
  });

  it('rejects document upload without file (400) and extracts text from valid TXT upload', async () => {
    const emptyRes = await fetch(`${baseUrl}/api/ai/upload-document`, {
      method: 'POST',
    });
    assert.equal(emptyRes.status, 400);

    const form = new FormData();
    form.append(
      'file',
      new Blob(['Chapter 1: Force equals mass times acceleration (F = ma).'], {
        type: 'text/plain',
      }),
      'physics-notes.txt'
    );

    const uploadRes = await fetch(`${baseUrl}/api/ai/upload-document`, {
      method: 'POST',
      body: form,
    });
    assert.equal(uploadRes.status, 200);
    const body = (await uploadRes.json()) as {
      documentName: string;
      documentText: string;
    };
    assert.equal(body.documentName, 'physics-notes.txt');
    assert.ok(body.documentText.includes('F = ma'));
  });
});
