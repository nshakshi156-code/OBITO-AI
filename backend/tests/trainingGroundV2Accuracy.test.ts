import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { calcDilution, calcMolarity, calcPh, calcSolubility, verifyMassConservation } from '../../services/chemistry/chemistryEngine';
import { calcOhmsLaw, calcPendulum, calcSpring, calcWave } from '../../services/physics/physicsEngine';
import { calcFieldOfView, calcPunnettSquare, calcTrophicEnergy, pairDnaStrand } from '../../services/biology/biologyEngine';
import { calcParallelCircuit, calcSeriesCircuit, calcVoltageDivider } from '../../services/electronics/circuitEngine';
import { calcDifferentialDrive, calcUltrasonicDistance } from '../../services/robotics/roboticsEngine';
import { generateLabRecord, scorePracticalExam } from '../../services/labs/practicalRecordEngine';

describe('TRAINING GROUND 2.0 — Scientific Simulation Accuracy Tests', () => {
  it('validates Chemistry engine (molarity, dilution C1V1=C2V2, solubility, pH, mass conservation)', () => {
    const m = calcMolarity(0.5, 2);
    assert.equal(m.valid, true);
    if (m.valid) assert.equal(m.molarityM, 0.25);

    const d = calcDilution(2.0, 100, 400);
    assert.equal(d.valid, true);
    if (d.valid) {
      assert.equal(d.c2M, 0.5);
      assert.equal(d.solventAddedMl, 300);
    }

    const s = calcSolubility(50, 100, 36);
    assert.equal(s.valid, true);
    if (s.valid) {
      assert.equal(s.dissolvedG, 36);
      assert.equal(s.undissolvedG, 14);
      assert.equal(s.saturated, true);
    }

    const ph = calcPh(1e-7);
    assert.equal(ph.valid, true);
    if (ph.valid) assert.ok(Math.abs(ph.ph - 7) < 1e-6);

    const cons = verifyMassConservation({ C: 6, H: 12, O: 18 }, { C: 6, H: 12, O: 18 });
    assert.equal(cons.balanced, true);
    assert.equal(cons.mismatches.length, 0);
  });

  it('validates Physics engine (pendulum, Hooke spring, Ohm law, wave v=f*lambda)', () => {
    const p = calcPendulum(1.0, 9.81);
    assert.equal(p.valid, true);
    if (p.valid) assert.ok(Math.abs(p.periodS - 2.006) < 0.01);

    const sp = calcSpring(100, 1, 0.2);
    assert.equal(sp.valid, true);
    if (sp.valid) {
      assert.equal(sp.forceN, -20);
      assert.ok(Math.abs(sp.potentialEnergyJ - 2.0) < 1e-9);
    }

    const ohm = calcOhmsLaw(12, 6);
    assert.equal(ohm.valid, true);
    if (ohm.valid) {
      assert.equal(ohm.currentA, 2);
      assert.equal(ohm.powerW, 24);
    }

    const w = calcWave(10, 2.5);
    assert.equal(w.valid, true);
    if (w.valid) assert.equal(w.speedMs, 25);
  });

  it('validates Biology engine (DNA pairing, Punnett square 3:1, trophic 10%, microscope FOV)', () => {
    const dna = pairDnaStrand('ATGC');
    assert.equal(dna.valid, true);
    if (dna.valid) assert.equal(dna.complement, 'TACG');

    const punnett = calcPunnettSquare('Aa', 'Aa');
    assert.equal(punnett.valid, true);
    if (punnett.valid) {
      assert.equal(punnett.counts.AA, 1);
      assert.equal(punnett.counts.Aa, 2);
      assert.equal(punnett.counts.aa, 1);
      assert.equal(punnett.dominantPercent, 75);
      assert.equal(punnett.recessivePercent, 25);
    }

    const trophic = calcTrophicEnergy(1000, 1);
    assert.equal(trophic.valid, true);
    if (trophic.valid) assert.equal(trophic.energyKcal, 100);

    const fov = calcFieldOfView(400);
    assert.equal(fov.valid, true);
  });

  it('validates Electronics circuit engine (series, parallel, voltage divider)', () => {
    const ser = calcSeriesCircuit(12, 100, 200);
    assert.equal(ser.valid, true);
    if (ser.valid) assert.equal(ser.reqOhms, 300);

    const par = calcParallelCircuit(12, 100, 100);
    assert.equal(par.valid, true);
    if (par.valid) assert.equal(par.reqOhms, 50);

    const vd = calcVoltageDivider(10, 1000, 1000);
    assert.equal(vd.valid, true);
    if (vd.valid) assert.equal(vd.vOut, 5);
  });

  it('validates Robotics kinematics & Practical Lab Record scoring', () => {
    const dd = calcDifferentialDrive(1.0, 1.0, 0.2);
    assert.equal(dd.valid, true);
    if (dd.valid) {
      assert.ok(dd.linearVelMs > 0);
      assert.equal(dd.angularVelRadS, 0);
      assert.equal(dd.motionLabel, 'Forward');
    }

    const ultra = calcUltrasonicDistance(1000);
    assert.equal(ultra.valid, true);

    const rec = generateLabRecord({
      lab: 'physics',
      mode: 'practical_exam',
      experimentTitle: 'Ohm Law Verification',
      objective: 'Verify V = IR.',
      requiredEquipment: ['Battery', 'Resistor', 'Ammeter', 'Voltmeter'],
      procedure: ['Connect series loop', 'Measure current'],
      observations: ['V=12V, I=2A'],
      calculations: 'R = 12 / 2 = 6 Ω',
      result: 'Verified linear V-I relation',
      conclusion: 'Resistor obeys Ohm law.',
      scorePercent: 95,
    });
    assert.equal(rec.mode, 'practical_exam');
    assert.equal(rec.scorePercent, 95);

    const score = scorePracticalExam({
      equipmentIdentifiedCorrect: 4,
      equipmentTotal: 4,
      observationsRecorded: 2,
      observationsRequired: 2,
      vivaCorrect: 3,
      vivaTotal: 4,
      resultAccurate: true,
    });
    assert.equal(score.totalPercent, 94);
  });
});
