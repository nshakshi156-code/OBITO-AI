import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  calcLedCircuit,
  calcParallelCircuit,
  calcRcCharge,
  calcSeriesCircuit,
  calcVoltageDivider,
} from '../../services/electronics/circuitEngine';

describe('PHASE 6: Interactive Electronics Circuit Engine', () => {
  it('solves series circuit Req, I, V1, V2 and verifies KVL', () => {
    const r = calcSeriesCircuit(12, 100, 200);
    assert.equal(r.valid, true);
    if (r.valid) {
      assert.equal(r.reqOhms, 300);
      assert.equal(r.currentMa, 40);
      assert.equal(r.v1, 4);
      assert.equal(r.v2, 8);
    }
    assert.equal(calcSeriesCircuit(12, 0, 200).valid, false);
  });

  it('solves parallel circuit Req and branch currents (KCL)', () => {
    const r = calcParallelCircuit(10, 100, 100);
    assert.equal(r.valid, true);
    if (r.valid) {
      assert.equal(r.reqOhms, 50);
      assert.equal(r.i1Ma, 100);
      assert.equal(r.i2Ma, 100);
      assert.equal(r.iTotalMa, 200);
    }
  });

  it('computes unloaded voltage divider Vout', () => {
    const r = calcVoltageDivider(9, 1000, 2000);
    assert.equal(r.valid, true);
    if (r.valid) {
      assert.equal(r.vOut, 6);
      assert.equal(r.currentMa, 3);
    }
  });

  it('computes RC time constant and step charge at t = tau', () => {
    const r = calcRcCharge(10, 1000, 100, 100);
    assert.equal(r.valid, true);
    if (r.valid) {
      assert.equal(r.tauMs, 100);
      assert.ok(Math.abs(r.percentCharged - 63.2) < 0.2);
      assert.equal(r.curve.length, 21);
    }
  });

  it('validates LED limiter safe vs overloaded vs open states', () => {
    const safe = calcLedCircuit(9, 350, 2.0, true);
    assert.equal(safe.valid, true);
    if (safe.valid) {
      assert.equal(safe.lit, true);
      assert.equal(safe.overloaded, false);
      assert.equal(safe.currentMa, 20);
    }
    const over = calcLedCircuit(9, 100, 2.0, true);
    assert.equal(over.valid, true);
    if (over.valid) assert.equal(over.overloaded, true);

    const open = calcLedCircuit(9, 350, 2.0, false);
    assert.equal(open.valid, true);
    if (open.valid) assert.equal(open.currentMa, 0);
  });
});
