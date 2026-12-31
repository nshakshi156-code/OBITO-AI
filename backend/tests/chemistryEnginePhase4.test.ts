import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  calcDilution,
  calcMolarity,
  calcPh,
  calcSolubility,
  verifyMassConservation,
} from '../../services/chemistry/chemistryEngine';

describe('PHASE 4: Interactive Chemistry Engine Calculations', () => {
  it('computes molarity M = n/V and rejects zero volume', () => {
    const r = calcMolarity(0.5, 2.0);
    assert.equal(r.valid, true);
    if (r.valid) assert.equal(r.molarityM, 0.25);
    assert.equal(calcMolarity(0.5, 0).valid, false);
  });

  it('computes dilution C1V1 = C2V2 and rejects V2 < V1', () => {
    const r = calcDilution(2.0, 100, 400);
    assert.equal(r.valid, true);
    if (r.valid) {
      assert.equal(r.c2M, 0.5);
      assert.equal(r.solventAddedMl, 300);
    }
    assert.equal(calcDilution(2.0, 200, 100).valid, false);
  });

  it('computes NaCl-in-water solubility saturation accurately', () => {
    const unsat = calcSolubility(20, 100, 36);
    assert.equal(unsat.valid, true);
    if (unsat.valid) {
      assert.equal(unsat.saturated, false);
      assert.equal(unsat.dissolvedG, 20);
      assert.equal(unsat.undissolvedG, 0);
    }
    const sat = calcSolubility(50, 100, 36);
    assert.equal(sat.valid, true);
    if (sat.valid) {
      assert.equal(sat.saturated, true);
      assert.equal(sat.dissolvedG, 36);
      assert.equal(sat.undissolvedG, 14);
    }
  });

  it('computes pH = -log10[H+] and verifies atom conservation', () => {
    const acid = calcPh(1e-3);
    assert.equal(acid.valid, true);
    if (acid.valid) {
      assert.equal(acid.ph, 3);
      assert.equal(acid.classification, 'Acidic');
    }
    const neutral = calcPh(1e-7);
    assert.equal(neutral.valid, true);
    if (neutral.valid) {
      assert.equal(neutral.ph, 7);
      assert.equal(neutral.classification, 'Neutral');
    }
    assert.equal(
      verifyMassConservation({ H: 4, O: 2 }, { H: 4, O: 2 }).balanced,
      true
    );
    assert.equal(
      verifyMassConservation({ H: 2, O: 2 }, { H: 4, O: 2 }).balanced,
      false
    );
  });
});
