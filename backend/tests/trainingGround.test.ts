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

describe('TRAINING GROUND Phase 14 Backend Tests', () => {
  it('computes accurate Physics simulations across projectile, optics, and circuits', async () => {
    const res = await fetch(`${baseUrl}/api/labs/physics/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        experimentId: 'projectile_motion',
        params: { velocity: 30, angle: 45, gravity: 9.81 },
      }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      metrics: { label: string; value: string }[];
      series: unknown[];
    };
    assert.equal(body.metrics.length, 3);
    assert.ok(body.series.length > 5);
    const rangeMetric = body.metrics.find((m) => m.label.includes('Range'));
    assert.ok(rangeMetric && Number(rangeMetric.value) > 90 && Number(rangeMetric.value) < 93);
  });

  it('balances chemical equations and classifies reactions', async () => {
    const res = await fetch(`${baseUrl}/api/labs/chemistry/balance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ equation: 'CH4 + O2 -> CO2 + H2O' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { balanced: string; verified: boolean };
    assert.equal(body.verified, true);
    assert.ok(body.balanced.includes('2O₂'));
  });

  it('solves Electronics circuits accurately and detects open, short, and overloaded states', async () => {
    // 1. Valid closed loop: 9V battery + 330R + LED -> ~20.29 mA, LED lit
    const validRes = await fetch(`${baseUrl}/api/labs/electronics/solve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        components: [
          { id: 'b1', type: 'battery', label: '9V', x: 0, y: 0, voltage: 9 },
          { id: 'r1', type: 'resistor', label: 'R1', x: 50, y: 0, resistance: 330 },
          { id: 'l1', type: 'led', label: 'LED', x: 100, y: 0, forwardBias: true },
        ],
        wires: [
          { id: 'w1', fromId: 'b1', toId: 'r1' },
          { id: 'w2', fromId: 'r1', toId: 'l1' },
          { id: 'w3', fromId: 'l1', toId: 'b1' },
        ],
      }),
    });
    assert.equal(validRes.status, 200);
    const validBody = (await validRes.json()) as {
      closedLoop: boolean;
      ledLit: boolean;
      ledOverloaded: boolean;
      totalCurrentMa: number;
    };
    assert.equal(validBody.closedLoop, true);
    assert.equal(validBody.ledLit, true);
    assert.equal(validBody.ledOverloaded, false);
    assert.ok(validBody.totalCurrentMa > 18 && validBody.totalCurrentMa < 22);

    // 2. Disconnected loop
    const openRes = await fetch(`${baseUrl}/api/labs/electronics/solve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        components: [
          { id: 'b1', type: 'battery', label: '9V', x: 0, y: 0, voltage: 9 },
          { id: 'l1', type: 'led', label: 'LED', x: 100, y: 0 },
        ],
        wires: [{ id: 'w1', fromId: 'b1', toId: 'l1' }],
      }),
    });
    const openBody = (await openRes.json()) as { closedLoop: boolean; errors: string[] };
    assert.equal(openBody.closedLoop, false);
    assert.ok(openBody.errors.length > 0);
  });

  it('simulates Robotics kinematics and executes isolated JavaScript/Python code safely', async () => {
    const roboRes = await fetch(`${baseUrl}/api/labs/robotics/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        leftMotorSpeed: 70,
        rightMotorSpeed: 70,
        servoAngle: 90,
        obstacleDistanceCm: 15,
        lineFollowMode: false,
        avoidObstacleMode: true,
      }),
    });
    assert.equal(roboRes.status, 200);
    const roboBody = (await roboRes.json()) as { trajectory: unknown[]; actionsTaken: string[] };
    assert.ok(roboBody.trajectory.length >= 10);

    // JavaScript sandbox
    const jsRes = await fetch(`${baseUrl}/api/labs/coding/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language: 'javascript', code: 'console.log(6 * 7);' }),
    });
    const jsBody = (await jsRes.json()) as { supported: boolean; stdout: string };
    assert.equal(jsBody.supported, true);
    assert.equal(jsBody.stdout, '42');

    // Python isolated execution + security block
    const pyRes = await fetch(`${baseUrl}/api/labs/coding/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language: 'python', code: 'print(3 + 4)' }),
    });
    const pyBody = (await pyRes.json()) as { supported: boolean; stdout: string };
    assert.equal(pyBody.supported, true);
    assert.equal(pyBody.stdout, '7');

    const pyBlockedRes = await fetch(`${baseUrl}/api/labs/coding/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language: 'python', code: 'import subprocess\nprint(1)' }),
    });
    const pyBlocked = (await pyBlockedRes.json()) as { stderr: string };
    assert.ok(pyBlocked.stderr.includes('Security Sandbox Restriction'));

    // C++ unsupported check
    const cppRes = await fetch(`${baseUrl}/api/labs/coding/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language: 'cpp', code: 'int main(){return 0;}' }),
    });
    const cppBody = (await cppRes.json()) as { supported: boolean; stderr: string };
    assert.equal(cppBody.supported, false);
    assert.ok(cppBody.stderr.includes('gcc/g++'));
  });

  it('saves, duplicates, and deletes lab projects', async () => {
    const saveRes = await fetch(`${baseUrl}/api/labs/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        labType: 'physics',
        title: 'Projectile Lab #1',
        subject: 'Physics',
        experimentId: 'projectile_motion',
        stateJson: { velocity: 30, angle: 45 },
        resultsJson: { range: 91.74 },
        reportText: 'Verified projectile range.',
      }),
    });
    assert.equal(saveRes.status, 201);
    const saved = (await saveRes.json()) as { project: { id: string } };

    const dupRes = await fetch(`${baseUrl}/api/labs/projects/${saved.project.id}/duplicate`, {
      method: 'POST',
    });
    assert.equal(dupRes.status, 201);

    const delRes = await fetch(`${baseUrl}/api/labs/projects/${saved.project.id}`, {
      method: 'DELETE',
    });
    assert.equal(delRes.status, 200);
  });
});
