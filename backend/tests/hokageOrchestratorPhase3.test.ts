import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, it } from 'node:test';

import {
  HokageOrchestrator,
  classifyTaskPriority,
} from '../src/services/hokageOrchestratorService';

describe('SHINOBI AUTONOMOUS COMMAND — PHASE 3 HOKAGE ORCHESTRATOR', () => {
  it('registers all 8 specialist agents honestly (all 8 operational after Phase 10)', () => {
    const tmpFile = path.join(os.tmpdir(), `hokage-test-${Date.now()}.json`);
    const engine = new HokageOrchestrator({ storePath: tmpFile });
    assert.equal(engine.listAgents().length, 8);
    assert.equal(engine.getStatus().operationalAgents, 8);
    assert.equal(engine.getAgent('ui-inspector')?.operational, true);
    assert.equal(engine.getAgent('build-master')?.operational, true);
    assert.equal(engine.getStatus().grokConnected, false);
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  });

  it('classifies severity, priority, owner approval, and specialist routing', () => {
    const sec = classifyTaskPriority('audit', 'Critical auth bypass vulnerability detected');
    assert.equal(sec.severity, 'CRITICAL');
    assert.equal(sec.priority, 1);
    assert.equal(sec.assignedAgent, 'security-guard');
    assert.equal(sec.requiresOwnerApproval, true);

    const build = classifyTaskPriority('eas', 'Android APK build failed');
    assert.equal(build.severity, 'HIGH');
    assert.equal(build.assignedAgent, 'build-master');
  });

  it('handles deduplication, file conflicts, valid/invalid transitions, cancellation, and restart recovery', () => {
    const tmpFile = path.join(os.tmpdir(), `hokage-persist-${Date.now()}.json`);
    try {
      const engine1 = new HokageOrchestrator({ storePath: tmpFile, maxConcurrentActive: 3 });

      const first = engine1.createTask({
        source: 'lint',
        description: 'Unused import in demo.ts',
        relatedFiles: ['src/demo.ts'],
      });
      assert.equal(first.deduplicated, false);

      // Duplicate active task is deduplicated
      const dup = engine1.createTask({
        source: 'lint',
        description: 'Unused import in demo.ts',
        relatedFiles: ['src/demo.ts'],
      });
      assert.equal(dup.deduplicated, true);
      assert.equal(dup.task.id, first.task.id);

      // Overlapping file triggers conflict flag
      const conflict = engine1.createTask({
        source: 'perf',
        description: 'Slow render in demo component',
        relatedFiles: ['src/demo.ts'],
      });
      assert.equal(conflict.task.hasFileConflict, true);

      // Invalid direct jump ASSIGNED -> COMPLETED rejected
      assert.throws(() => engine1.transitionTask(first.task.id, 'COMPLETED'), /Invalid transition/);

      // Invalid agent message rejected
      assert.throws(
        () => engine1.addAgentMessage(first.task.id, { fromAgent: 'rogue-bot', summary: 'hi' }),
        /Invalid agent message/
      );

      // Valid message + cancellation
      engine1.addAgentMessage(first.task.id, { fromAgent: 'bug-hunter', summary: 'Located unused line.' });
      engine1.cancelTask(first.task.id, 'Owner cancelled.');
      assert.equal(engine1.getTask(first.task.id)?.status, 'CANCELLED');

      // Simulate backend restart -> load persisted state from disk
      const engine2 = new HokageOrchestrator({ storePath: tmpFile });
      const recovered = engine2.getTask(first.task.id);
      assert.ok(recovered);
      assert.equal(recovered?.status, 'CANCELLED');
      assert.equal(recovered?.messages.length, 3);
    } finally {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    }
  });
});
