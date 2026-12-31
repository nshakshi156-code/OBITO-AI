import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  calcFieldOfView,
  calcPunnettSquare,
  calcTrophicEnergy,
  pairDnaStrand,
} from '../../services/biology/biologyEngine';

describe('PHASE 5: Interactive Biology Engine Calculations', () => {
  it('pairs DNA bases, computes GC% and hydrogen bonds, and rejects invalid bases', () => {
    const r = pairDnaStrand('ATGC');
    assert.equal(r.valid, true);
    if (r.valid) {
      assert.equal(r.complement, 'TACG');
      assert.equal(r.gcPercent, 50);
      assert.equal(r.hydrogenBonds, 10);
    }
    assert.equal(pairDnaStrand('ATGX').valid, false);
    assert.equal(pairDnaStrand('').valid, false);
  });

  it('computes Mendelian Punnett square ratios for Aa x Aa and AA x aa', () => {
    const het = calcPunnettSquare('Aa', 'Aa');
    assert.equal(het.valid, true);
    if (het.valid) {
      assert.equal(het.dominantPercent, 75);
      assert.equal(het.recessivePercent, 25);
      assert.equal(het.counts.Aa, 2);
    }
    const test = calcPunnettSquare('AA', 'aa');
    assert.equal(test.valid, true);
    if (test.valid) {
      assert.equal(test.dominantPercent, 100);
      assert.equal(test.recessivePercent, 0);
    }
  });

  it('applies Lindeman 10% trophic energy law across levels', () => {
    const p = calcTrophicEnergy(10000, 0);
    assert.equal(p.valid, true);
    if (p.valid) assert.equal(p.energyKcal, 10000);

    const s = calcTrophicEnergy(10000, 2);
    assert.equal(s.valid, true);
    if (s.valid) {
      assert.equal(s.energyKcal, 100);
      assert.equal(s.percentOfProducer, 1);
    }
    assert.equal(calcTrophicEnergy(0, 1).valid, false);
  });

  it('computes microscope field of view and rejects out-of-range magnification', () => {
    const r = calcFieldOfView(400);
    assert.equal(r.valid, true);
    if (r.valid) {
      assert.equal(r.fovMm, 0.45);
      assert.equal(r.fovUm, 450);
      assert.equal(r.scaleBarUm, 90);
    }
    assert.equal(calcFieldOfView(10).valid, false);
  });
});
