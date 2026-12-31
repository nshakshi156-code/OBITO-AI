import assert from 'node:assert/strict';
import express from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { describe, it } from 'node:test';

import {
  BuildMasterService,
  classifyBuildFailure,
  verifyBuildArtifactFile,
} from '../src/services/buildMasterService';
import {
  UiInspectorService,
  scanTsxForUiIssues,
} from '../src/services/uiInspectorService';
import { HokageOrchestrator } from '../src/services/hokageOrchestratorService';
import { createOwnerAuthMiddleware } from '../src/middleware/ownerAuthMiddleware';
import { createOwnerRouter } from '../src/routes/ownerRoutes';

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

describe('SHINOBI AUTONOMOUS COMMAND — PHASE 10 UI INSPECTOR & BUILD MASTER', () => {
  it('UI INSPECTOR detects no-op handlers, overflow widths, and missing KeyboardAvoidingView, tracks all 18 modules, and persists', () => {
    const sample = `
      export function Screen() {
        return (
          <View style={{ width: 600 }}>
            <TextInput placeholder="Name" />
            <TouchableOpacity onPress={() => {}} />
          </View>
        );
      }
    `;
    const issues = scanTsxForUiIssues(sample, 'app/modules/demo.tsx', 'DASHBOARD');
    assert.ok(issues.some((i) => i.category === 'interaction'));
    assert.ok(issues.some((i) => i.category === 'responsiveness' && i.summary.includes('600px')));
    assert.ok(issues.some((i) => i.summary.includes('KeyboardAvoidingView')));

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shinobi-ui-'));
    try {
      const orch = new HokageOrchestrator({ storePath: path.join(tmpDir, 'hk.json'), maxConcurrentActive: 5 });
      const ui1 = new UiInspectorService({ storePath: path.join(tmpDir, 'ui.json'), orchestrator: orch });
      assert.equal(ui1.getStatus().trackedModules, 18);
      const run = ui1.inspectFiles([{ file: 'app/modules/demo.tsx', module: 'DASHBOARD', source: sample }]);
      assert.equal(run.visualRenderStatus, 'NOT TESTED');
      assert.equal(run.findingsCreated, 3);

      const ui2 = new UiInspectorService({ storePath: path.join(tmpDir, 'ui.json'), orchestrator: orch });
      assert.equal(ui2.listFindings().length, 3);
      assert.equal(ui2.getHistory().length, 1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('BUILD MASTER classifies Gradle/Metro/TS/dep errors, inspects real app.json/eas.json, checks ZIP headers, escalates to HOKAGE, and persists', () => {
    assert.equal(classifyBuildFailure('Execution failed for task :app:compileReleaseKotlin').category, 'GRADLE_ERROR');
    assert.equal(classifyBuildFailure('Unable to resolve module ./missing').category, 'METRO_RESOLUTION_ERROR');
    assert.equal(classifyBuildFailure('error TS2322: Type string is not assignable').category, 'TYPESCRIPT_ERROR');
    assert.equal(classifyBuildFailure('npm ERR! ERESOLVE unable to resolve dependency tree').category, 'DEPENDENCY_CONFLICT');

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shinobi-bm-'));
    try {
      fs.writeFileSync(
        path.join(tmpDir, 'app.json'),
        JSON.stringify({ expo: { name: 'OBITO AI', slug: 'obito-ai', version: '1.0.0', android: { package: 'com.obitoai.academy' } } }),
        'utf8'
      );
      fs.writeFileSync(
        path.join(tmpDir, 'eas.json'),
        JSON.stringify({ build: { development: {}, preview: {}, production: {} } }),
        'utf8'
      );
      const fakeApk = path.join(tmpDir, 'fixture.apk');
      fs.writeFileSync(fakeApk, Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00, 0x00]));
      const check = verifyBuildArtifactFile(fakeApk);
      assert.equal(check.exists, true);
      assert.equal(check.validZipHeader, true);
      assert.equal(check.installVerifiedOnDevice, false);

      const orch = new HokageOrchestrator({ storePath: path.join(tmpDir, 'hk.json'), maxConcurrentActive: 5 });
      const bld1 = new BuildMasterService({ storePath: path.join(tmpDir, 'bld.json'), repoRoot: tmpDir, orchestrator: orch });
      const snap = bld1.inspectBuildConfig();
      assert.equal(snap.androidPackage, 'com.obitoai.academy');
      assert.deepEqual(snap.easProfiles, ['development', 'preview', 'production']);

      const fail = bld1.recordBuildFailure('Execution failed for task :app:compileReleaseKotlin', 'Gradle Kotlin error');
      assert.ok(fail.relatedTaskId);

      const bld2 = new BuildMasterService({ storePath: path.join(tmpDir, 'bld.json'), repoRoot: tmpDir, orchestrator: orch });
      assert.equal(bld2.listFailures().length, 1);
      assert.equal(bld2.getHistory().length, 1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('enforces owner-only access on /api/owner/ui/* and /api/owner/build/*', async () => {
    const srv = await startOwnerServer();
    try {
      const unauth = await fetch(`${srv.baseUrl}/api/owner/ui/status`);
      assert.equal(unauth.status, 401);
      const student = await fetch(`${srv.baseUrl}/api/owner/build/status`, {
        headers: { Authorization: 'Bearer valid-student-token' },
      });
      assert.equal(student.status, 403);

      for (const route of [
        '/ui/status',
        '/ui/findings',
        '/ui/inspection-history',
        '/build/status',
        '/build/history',
        '/build/failures',
      ]) {
        const res = await fetch(`${srv.baseUrl}/api/owner${route}`, {
          headers: { Authorization: 'Bearer valid-owner-token' },
        });
        assert.equal(res.status, 200, `Expected 200 for ${route}`);
      }
    } finally {
      await srv.close();
    }
  });
});
