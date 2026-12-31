export interface CircuitValidationError {
  valid: false;
  error: string;
}

export interface SeriesResult {
  valid: true;
  reqOhms: number;
  currentA: number;
  currentMa: number;
  v1: number;
  v2: number;
  powerW: number;
  assumptions: string;
}

export function calcSeriesCircuit(
  vSupply: number,
  r1Ohms: number,
  r2Ohms: number
): SeriesResult | CircuitValidationError {
  if (!Number.isFinite(vSupply) || vSupply < 0) {
    return { valid: false, error: 'Supply voltage must be ≥ 0 V.' };
  }
  if (!Number.isFinite(r1Ohms) || r1Ohms <= 0 || !Number.isFinite(r2Ohms) || r2Ohms <= 0) {
    return { valid: false, error: 'Resistances R₁ and R₂ must be > 0 Ω.' };
  }
  const reqOhms = r1Ohms + r2Ohms;
  const currentA = vSupply / reqOhms;
  return {
    valid: true,
    reqOhms: Number(reqOhms.toFixed(2)),
    currentA: Number(currentA.toFixed(5)),
    currentMa: Number((currentA * 1000).toFixed(2)),
    v1: Number((currentA * r1Ohms).toFixed(3)),
    v2: Number((currentA * r2Ohms).toFixed(3)),
    powerW: Number((vSupply * currentA).toFixed(4)),
    assumptions: 'Ideal DC voltage source, zero wire resistance, ideal ohmic resistors.',
  };
}

export interface ParallelResult {
  valid: true;
  reqOhms: number;
  i1Ma: number;
  i2Ma: number;
  iTotalMa: number;
  powerW: number;
  assumptions: string;
}

export function calcParallelCircuit(
  vSupply: number,
  r1Ohms: number,
  r2Ohms: number
): ParallelResult | CircuitValidationError {
  if (!Number.isFinite(vSupply) || vSupply < 0) {
    return { valid: false, error: 'Supply voltage must be ≥ 0 V.' };
  }
  if (!Number.isFinite(r1Ohms) || r1Ohms <= 0 || !Number.isFinite(r2Ohms) || r2Ohms <= 0) {
    return { valid: false, error: 'Resistances R₁ and R₂ must be > 0 Ω.' };
  }
  const reqOhms = (r1Ohms * r2Ohms) / (r1Ohms + r2Ohms);
  const i1A = vSupply / r1Ohms;
  const i2A = vSupply / r2Ohms;
  const iTotA = i1A + i2A;
  return {
    valid: true,
    reqOhms: Number(reqOhms.toFixed(2)),
    i1Ma: Number((i1A * 1000).toFixed(2)),
    i2Ma: Number((i2A * 1000).toFixed(2)),
    iTotalMa: Number((iTotA * 1000).toFixed(2)),
    powerW: Number((vSupply * iTotA).toFixed(4)),
    assumptions: 'Ideal parallel branches sharing identical node voltage Vsupply.',
  };
}

export interface VoltageDividerResult {
  valid: true;
  vOut: number;
  ratio: number;
  currentMa: number;
  assumptions: string;
}

export function calcVoltageDivider(
  vIn: number,
  r1Ohms: number,
  r2Ohms: number
): VoltageDividerResult | CircuitValidationError {
  if (!Number.isFinite(vIn) || vIn < 0) {
    return { valid: false, error: 'Input voltage must be ≥ 0 V.' };
  }
  if (!Number.isFinite(r1Ohms) || r1Ohms < 0 || !Number.isFinite(r2Ohms) || r2Ohms <= 0) {
    return { valid: false, error: 'R₁ must be ≥ 0 Ω and R₂ must be > 0 Ω.' };
  }
  const ratio = r2Ohms / (r1Ohms + r2Ohms);
  const vOut = vIn * ratio;
  const currentMa = (vIn / (r1Ohms + r2Ohms)) * 1000;
  return {
    valid: true,
    vOut: Number(vOut.toFixed(3)),
    ratio: Number(ratio.toFixed(3)),
    currentMa: Number(currentMa.toFixed(2)),
    assumptions: 'Unloaded voltage divider (infinite load impedance at Vout).',
  };
}

export interface RcTransientResult {
  valid: true;
  tauMs: number;
  vAtTime: number;
  percentCharged: number;
  curve: { tMs: number; v: number }[];
  assumptions: string;
}

export function calcRcCharge(
  vIn: number,
  rOhms: number,
  cUf: number,
  timeMs: number
): RcTransientResult | CircuitValidationError {
  if (!Number.isFinite(vIn) || vIn <= 0) {
    return { valid: false, error: 'Input voltage must be > 0 V.' };
  }
  if (!Number.isFinite(rOhms) || rOhms <= 0 || !Number.isFinite(cUf) || cUf <= 0) {
    return { valid: false, error: 'R and C must both be > 0.' };
  }
  if (!Number.isFinite(timeMs) || timeMs < 0) {
    return { valid: false, error: 'Time must be ≥ 0 ms.' };
  }
  const tauMs = rOhms * (cUf * 1e-6) * 1000;
  const vAtTime = vIn * (1 - Math.exp(-timeMs / tauMs));
  const curve = Array.from({ length: 21 }, (_, i) => {
    const tMs = Number(((i / 20) * tauMs * 5).toFixed(2));
    return {
      tMs,
      v: Number((vIn * (1 - Math.exp(-tMs / tauMs))).toFixed(3)),
    };
  });
  return {
    valid: true,
    tauMs: Number(tauMs.toFixed(2)),
    vAtTime: Number(vAtTime.toFixed(3)),
    percentCharged: Number(((vAtTime / vIn) * 100).toFixed(1)),
    curve,
    assumptions: 'Ideal step response from Vc(0) = 0 V; no capacitor leakage.',
  };
}

export interface LedLimiterResult {
  valid: true;
  lit: boolean;
  overloaded: boolean;
  currentMa: number;
  resistorDropV: number;
  resistorPowerMw: number;
  status: string;
  assumptions: string;
}

export function calcLedCircuit(
  vSupply: number,
  rOhms: number,
  vForward = 2.0,
  switchClosed = true
): LedLimiterResult | CircuitValidationError {
  if (!Number.isFinite(vSupply) || vSupply < 0) {
    return { valid: false, error: 'Supply voltage must be ≥ 0 V.' };
  }
  if (!Number.isFinite(rOhms) || rOhms <= 0) {
    return { valid: false, error: 'Series resistor R must be > 0 Ω.' };
  }
  if (!switchClosed) {
    return {
      valid: true,
      lit: false,
      overloaded: false,
      currentMa: 0,
      resistorDropV: 0,
      resistorPowerMw: 0,
      status: 'Open circuit — switch is open.',
      assumptions: 'Ideal LED model with forward drop Vf.',
    };
  }
  if (vSupply <= vForward) {
    return {
      valid: true,
      lit: false,
      overloaded: false,
      currentMa: 0,
      resistorDropV: 0,
      resistorPowerMw: 0,
      status: `Supply (${vSupply}V) ≤ Vf (${vForward}V) — LED cannot turn on.`,
      assumptions: 'Ideal piecewise-linear diode model (Vf constant).',
    };
  }
  const resistorDropV = vSupply - vForward;
  const currentMa = (resistorDropV / rOhms) * 1000;
  const overloaded = currentMa > 25;
  const resistorPowerMw = resistorDropV * currentMa;
  return {
    valid: true,
    lit: true,
    overloaded,
    currentMa: Number(currentMa.toFixed(2)),
    resistorDropV: Number(resistorDropV.toFixed(2)),
    resistorPowerMw: Number(resistorPowerMw.toFixed(1)),
    status: overloaded
      ? `OVERCURRENT (${currentMa.toFixed(1)} mA > 25 mA) — increase R!`
      : `SAFE LIT (${currentMa.toFixed(1)} mA).`,
    assumptions: `Ideal LED with constant Vf = ${vForward} V.`,
  };
}
