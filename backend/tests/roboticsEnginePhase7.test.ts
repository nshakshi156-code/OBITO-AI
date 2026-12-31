import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  calc2DofArm,
  calcDifferentialDrive,
  calcUltrasonicDistance,
  executeRobotBlocks,
} from '../../services/robotics/roboticsEngine';

describe('PHASE 7: Interactive Robotics Kinematics & Block Engine', () => {
  it('computes differential drive forward and pivot velocities', () => {
    const fwd = calcDifferentialDrive(50, 50, 0.8, 0.16);
    assert.equal(fwd.valid, true);
    if (fwd.valid) {
      assert.equal(fwd.linearVelMs, 0.4);
      assert.equal(fwd.angularVelRadS, 0);
      assert.equal(fwd.motionLabel, 'Forward');
    }
    const pivot = calcDifferentialDrive(-50, 50, 0.8, 0.16);
    assert.equal(pivot.valid, true);
    if (pivot.valid) {
      assert.equal(pivot.linearVelMs, 0);
      assert.equal(pivot.motionLabel, 'Pivot Left');
    }
    assert.equal(calcDifferentialDrive(120, 50).valid, false);
  });

  it('computes ultrasonic distance d = (v * t) / 2 accurately', () => {
    const r = calcUltrasonicDistance(1000, 343);
    assert.equal(r.valid, true);
    if (r.valid) assert.equal(r.distanceCm, 17.15);
    assert.equal(calcUltrasonicDistance(-5).valid, false);
  });

  it('computes 2-DOF planar arm forward kinematics', () => {
    const flat = calc2DofArm(0, 0, 12, 10);
    assert.equal(flat.valid, true);
    if (flat.valid) {
      assert.equal(flat.xCm, 22);
      assert.equal(flat.yCm, 0);
    }
  });

  it('executes block sequence including REPEAT_PREV_2X loop and PICK', () => {
    const res = executeRobotBlocks(['FWD', 'REPEAT_PREV_2X', 'LEFT', 'PICK'], { x: 2, y: 2 }, 5);
    assert.equal(res.x, 3);
    assert.equal(res.y, 4);
    assert.equal(res.dir, 0); // North
    assert.equal(res.pickedCount, 1);
    assert.equal(res.stepsExecuted, 5);
  });
});
