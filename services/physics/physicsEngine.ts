export interface GraphPoint {
  x: number;
  y: number;
}

export interface PhysicsValidationError {
  valid: false;
  error: string;
}

export interface PendulumResult {
  valid: true;
  periodS: number;
  frequencyHz: number;
  omegaRadS: number;
  curve: GraphPoint[];
  assumptions: string;
}

export function calcPendulum(lengthM: number, gravity = 9.81): PendulumResult | PhysicsValidationError {
  if (!Number.isFinite(lengthM) || lengthM <= 0) {
    return { valid: false, error: 'Length (L) must be a positive finite number in meters.' };
  }
  if (!Number.isFinite(gravity) || gravity <= 0) {
    return { valid: false, error: 'Gravity (g) must be a positive finite number in m/s².' };
  }
  const omegaRadS = Math.sqrt(gravity / lengthM);
  const periodS = 2 * Math.PI * Math.sqrt(lengthM / gravity);
  const frequencyHz = 1 / periodS;
  const curve: GraphPoint[] = [];
  for (let i = 1; i <= 8; i++) {
    const l = Number((i * 0.5).toFixed(2));
    curve.push({ x: l, y: Number((2 * Math.PI * Math.sqrt(l / gravity)).toFixed(3)) });
  }
  return {
    valid: true,
    periodS,
    frequencyHz,
    omegaRadS,
    curve,
    assumptions: 'Small-angle approximation (θ < 15°), massless cord, no air drag.',
  };
}

export interface SpringResult {
  valid: true;
  forceN: number;
  potentialEnergyJ: number;
  periodS: number;
  curve: GraphPoint[];
  assumptions: string;
}

export function calcSpring(
  kNm: number,
  massKg: number,
  extensionM: number
): SpringResult | PhysicsValidationError {
  if (!Number.isFinite(kNm) || kNm <= 0) {
    return { valid: false, error: 'Spring constant (k) must be > 0 N/m.' };
  }
  if (!Number.isFinite(massKg) || massKg <= 0) {
    return { valid: false, error: 'Mass (m) must be > 0 kg.' };
  }
  if (!Number.isFinite(extensionM) || extensionM < 0) {
    return { valid: false, error: 'Extension (x) must be ≥ 0 m.' };
  }
  const forceN = -kNm * extensionM;
  const potentialEnergyJ = 0.5 * kNm * extensionM * extensionM;
  const periodS = 2 * Math.PI * Math.sqrt(massKg / kNm);
  const curve: GraphPoint[] = [];
  for (let i = 0; i <= 6; i++) {
    const x = Number((i * 0.1).toFixed(2));
    curve.push({ x, y: Number((kNm * x).toFixed(2)) });
  }
  return {
    valid: true,
    forceN,
    potentialEnergyJ,
    periodS,
    curve,
    assumptions: 'Ideal linear Hooke spring (elastic limit not exceeded), massless spring.',
  };
}

export interface OhmsLawResult {
  valid: true;
  currentA: number;
  currentMa: number;
  powerW: number;
  curve: GraphPoint[];
  assumptions: string;
}

export function calcOhmsLaw(
  voltageV: number,
  resistanceOhm: number
): OhmsLawResult | PhysicsValidationError {
  if (!Number.isFinite(voltageV) || voltageV < 0) {
    return { valid: false, error: 'Voltage (V) must be ≥ 0 V.' };
  }
  if (!Number.isFinite(resistanceOhm) || resistanceOhm <= 0) {
    return { valid: false, error: 'Resistance (R) must be > 0 Ω.' };
  }
  const currentA = voltageV / resistanceOhm;
  const powerW = voltageV * currentA;
  const curve: GraphPoint[] = [];
  for (let i = 0; i <= 6; i++) {
    const v = Number((i * 2).toFixed(1));
    curve.push({ x: Number(((v / resistanceOhm) * 1000).toFixed(2)), y: v });
  }
  return {
    valid: true,
    currentA,
    currentMa: currentA * 1000,
    powerW,
    curve,
    assumptions: 'Ohmic linear resistor at constant temperature; zero source internal resistance.',
  };
}

export interface WaveResult {
  valid: true;
  speedMs: number;
  periodS: number;
  curve: GraphPoint[];
  assumptions: string;
}

export function calcWave(
  frequencyHz: number,
  wavelengthM: number
): WaveResult | PhysicsValidationError {
  if (!Number.isFinite(frequencyHz) || frequencyHz <= 0) {
    return { valid: false, error: 'Frequency (f) must be > 0 Hz.' };
  }
  if (!Number.isFinite(wavelengthM) || wavelengthM <= 0) {
    return { valid: false, error: 'Wavelength (λ) must be > 0 m.' };
  }
  const speedMs = frequencyHz * wavelengthM;
  const periodS = 1 / frequencyHz;
  const curve: GraphPoint[] = [];
  for (let i = 0; i <= 12; i++) {
    const x = Number(((i / 12) * wavelengthM).toFixed(2));
    curve.push({ x, y: Number(Math.sin((2 * Math.PI * x) / wavelengthM).toFixed(3)) });
  }
  return {
    valid: true,
    speedMs,
    periodS,
    curve,
    assumptions: 'Uniform non-dispersive medium with no wave attenuation.',
  };
}

export interface InclinedPlaneResult {
  valid: true;
  parallelForceN: number;
  normalForceN: number;
  maxFrictionN: number;
  netAccelMs2: number;
  assumptions: string;
}

export function calcInclinedPlane(
  massKg: number,
  angleDeg: number,
  mu: number,
  gravity = 9.81
): InclinedPlaneResult | PhysicsValidationError {
  if (!Number.isFinite(massKg) || massKg <= 0) {
    return { valid: false, error: 'Mass must be > 0 kg.' };
  }
  if (!Number.isFinite(angleDeg) || angleDeg <= 0 || angleDeg >= 90) {
    return { valid: false, error: 'Ramp angle must be between 0° and 90°.' };
  }
  if (!Number.isFinite(mu) || mu < 0) {
    return { valid: false, error: 'Friction coefficient (μ) must be ≥ 0.' };
  }
  const rad = (angleDeg * Math.PI) / 180;
  const parallelForceN = massKg * gravity * Math.sin(rad);
  const normalForceN = massKg * gravity * Math.cos(rad);
  const maxFrictionN = mu * normalForceN;
  const netForce = Math.max(0, parallelForceN - maxFrictionN);
  return {
    valid: true,
    parallelForceN,
    normalForceN,
    maxFrictionN,
    netAccelMs2: netForce / massKg,
    assumptions: 'Rigid flat ramp, constant kinetic/static μ approximation, no air drag.',
  };
}
