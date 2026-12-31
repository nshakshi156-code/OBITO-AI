import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  calcInclinedPlane,
  calcOhmsLaw,
  calcPendulum,
  calcSpring,
  calcWave,
} from '../../services/physics/physicsEngine';

describe('PHASE 3: Real Physics Experiment Engine Calculations', () => {
  it('computes accurate simple pendulum period T = 2π√(L/g) and rejects invalid inputs', () => {
    const res = calcPendulum(1.0, 9.81);
    assert.equal(res.valid, true);
    if (res.valid) {
      assert.ok(Math.abs(res.periodS - 2.006) < 0.01);
      assert.equal(res.curve.length, 8);
    }
    assert.equal(calcPendulum(0).valid, false);
    assert.equal(calcPendulum(-2).valid, false);
  });

  it('computes Hooke Law F = -kx and spring SHM period accurately', () => {
    const res = calcSpring(50, 2, 0.2);
    assert.equal(res.valid, true);
    if (res.valid) {
      assert.equal(res.forceN, -10);
      assert.ok(Math.abs(res.potentialEnergyJ - 1.0) < 1e-6);
      assert.ok(Math.abs(res.periodS - 2 * Math.PI * Math.sqrt(2 / 50)) < 1e-6);
    }
    assert.equal(calcSpring(0, 1, 0.1).valid, false);
  });

  it('computes Ohm Law I = V/R and P = V*I accurately', () => {
    const res = calcOhmsLaw(12, 300);
    assert.equal(res.valid, true);
    if (res.valid) {
      assert.ok(Math.abs(res.currentA - 0.04) < 1e-6);
      assert.ok(Math.abs(res.currentMa - 40) < 1e-6);
      assert.ok(Math.abs(res.powerW - 0.48) < 1e-6);
    }
    assert.equal(calcOhmsLaw(12, 0).valid, false);
  });

  it('computes wave relationship v = fλ and inclined plane acceleration accurately', () => {
    const w = calcWave(5, 2.5);
    assert.equal(w.valid, true);
    if (w.valid) {
      assert.equal(w.speedMs, 12.5);
      assert.equal(w.periodS, 0.2);
    }
    const p = calcInclinedPlane(10, 30, 0.0, 9.81);
    assert.equal(p.valid, true);
    if (p.valid) {
      assert.ok(Math.abs(p.netAccelMs2 - 4.905) < 0.01);
    }
    assert.equal(calcInclinedPlane(10, 90, 0.1).valid, false);
  });
});
