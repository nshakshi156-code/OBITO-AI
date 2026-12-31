export interface RoboValidationError {
  valid: false;
  error: string;
}

export interface DiffDriveResult {
  valid: true;
  linearVelMs: number;
  angularVelRadS: number;
  motionLabel: 'Forward' | 'Reverse' | 'Stopped' | 'Pivot Left' | 'Pivot Right' | 'Curve Left' | 'Curve Right';
  assumptions: string;
}

export function calcDifferentialDrive(
  leftPercent: number,
  rightPercent: number,
  maxWheelSpeedMs = 0.8,
  wheelBaseM = 0.16
): DiffDriveResult | RoboValidationError {
  if (!Number.isFinite(leftPercent) || leftPercent < -100 || leftPercent > 100) {
    return { valid: false, error: 'Left wheel speed must be between -100% and 100%.' };
  }
  if (!Number.isFinite(rightPercent) || rightPercent < -100 || rightPercent > 100) {
    return { valid: false, error: 'Right wheel speed must be between -100% and 100%.' };
  }
  if (!Number.isFinite(wheelBaseM) || wheelBaseM <= 0) {
    return { valid: false, error: 'Wheelbase must be > 0 m.' };
  }
  const vl = (leftPercent / 100) * maxWheelSpeedMs;
  const vr = (rightPercent / 100) * maxWheelSpeedMs;
  const linearVelMs = (vl + vr) / 2;
  const angularVelRadS = (vr - vl) / wheelBaseM;

  let motionLabel: DiffDriveResult['motionLabel'] = 'Stopped';
  if (Math.abs(vl) < 1e-4 && Math.abs(vr) < 1e-4) motionLabel = 'Stopped';
  else if (Math.abs(vl - vr) < 1e-4) motionLabel = linearVelMs > 0 ? 'Forward' : 'Reverse';
  else if (Math.abs(linearVelMs) < 1e-4) motionLabel = angularVelRadS > 0 ? 'Pivot Left' : 'Pivot Right';
  else motionLabel = angularVelRadS > 0 ? 'Curve Left' : 'Curve Right';

  return {
    valid: true,
    linearVelMs: Number(linearVelMs.toFixed(3)),
    angularVelRadS: Number(angularVelRadS.toFixed(3)),
    motionLabel,
    assumptions: `Ideal differential drive (no wheel slip); max wheel speed ${maxWheelSpeedMs} m/s, wheelbase ${wheelBaseM} m.`,
  };
}

export interface UltrasonicResult {
  valid: true;
  distanceCm: number;
  assumptions: string;
}

export function calcUltrasonicDistance(
  echoTimeUs: number,
  speedOfSoundMs = 343
): UltrasonicResult | RoboValidationError {
  if (!Number.isFinite(echoTimeUs) || echoTimeUs < 0) {
    return { valid: false, error: 'Echo time must be ≥ 0 µs.' };
  }
  const distanceM = (speedOfSoundMs * (echoTimeUs * 1e-6)) / 2;
  return {
    valid: true,
    distanceCm: Number((distanceM * 100).toFixed(2)),
    assumptions: `Speed of sound ${speedOfSoundMs} m/s in dry air at 20°C; d = (v × t) / 2.`,
  };
}

export interface ArmKinematicsResult {
  valid: true;
  xCm: number;
  yCm: number;
  elbowXCm: number;
  elbowYCm: number;
  assumptions: string;
}

export function calc2DofArm(
  shoulderDeg: number,
  elbowDeg: number,
  l1Cm = 12,
  l2Cm = 10
): ArmKinematicsResult | RoboValidationError {
  if (!Number.isFinite(shoulderDeg) || !Number.isFinite(elbowDeg)) {
    return { valid: false, error: 'Joint angles must be finite numbers.' };
  }
  const th1 = (shoulderDeg * Math.PI) / 180;
  const th2 = (elbowDeg * Math.PI) / 180;
  const elbowXCm = l1Cm * Math.cos(th1);
  const elbowYCm = l1Cm * Math.sin(th1);
  const xCm = elbowXCm + l2Cm * Math.cos(th1 + th2);
  const yCm = elbowYCm + l2Cm * Math.sin(th1 + th2);
  return {
    valid: true,
    elbowXCm: Number(elbowXCm.toFixed(2)),
    elbowYCm: Number(elbowYCm.toFixed(2)),
    xCm: Number(xCm.toFixed(2)),
    yCm: Number(yCm.toFixed(2)),
    assumptions: `Planar 2-DOF rigid-link forward kinematics (L₁=${l1Cm} cm, L₂=${l2Cm} cm).`,
  };
}

export type RoboBlock = 'FWD' | 'LEFT' | 'RIGHT' | 'IF_OBS_LEFT' | 'REPEAT_PREV_2X' | 'PICK';

export interface BlockExecResult {
  x: number;
  y: number;
  dir: 0 | 1 | 2 | 3; // 0=N, 1=E, 2=S, 3=W
  pickedCount: number;
  avoidedCount: number;
  stepsExecuted: number;
}

export function executeRobotBlocks(
  blocks: RoboBlock[],
  obstacle: { x: number; y: number } = { x: 2, y: 2 },
  gridSize = 5
): BlockExecResult {
  let x = 0;
  let y = gridSize - 1;
  let dir = 1; // Facing East
  let pickedCount = 0;
  let avoidedCount = 0;
  let stepsExecuted = 0;

  const tryStep = () => {
    const nx = dir === 1 ? Math.min(gridSize - 1, x + 1) : dir === 3 ? Math.max(0, x - 1) : x;
    const ny = dir === 0 ? Math.max(0, y - 1) : dir === 2 ? Math.min(gridSize - 1, y + 1) : y;
    if (nx === obstacle.x && ny === obstacle.y) return false;
    x = nx;
    y = ny;
    return true;
  };

  const expanded: RoboBlock[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b === 'REPEAT_PREV_2X' && expanded.length > 0) {
      const prev = expanded[expanded.length - 1];
      expanded.push(prev, prev);
    } else if (b !== 'REPEAT_PREV_2X') {
      expanded.push(b);
    }
  }

  for (const b of expanded) {
    stepsExecuted += 1;
    if (b === 'LEFT') dir = (dir + 3) % 4;
    else if (b === 'RIGHT') dir = (dir + 1) % 4;
    else if (b === 'PICK') pickedCount += 1;
    else if (b === 'IF_OBS_LEFT') {
      if (!tryStep()) {
        dir = (dir + 3) % 4;
        avoidedCount += 1;
      }
    } else if (b === 'FWD') {
      if (!tryStep()) avoidedCount += 1;
    }
  }

  return { x, y, dir: dir as 0 | 1 | 2 | 3, pickedCount, avoidedCount, stepsExecuted };
}
