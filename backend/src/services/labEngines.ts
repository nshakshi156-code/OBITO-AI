import { spawn } from 'child_process';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import vm from 'vm';

// ---------------------------------------------------------------------------
// 1. PHYSICS SIMULATION ENGINE (12 EXPERIMENTS)
// ---------------------------------------------------------------------------
export type PhysicsExperimentId =
  | 'newtons_laws'
  | 'projectile_motion'
  | 'gravity'
  | 'friction'
  | 'work_energy'
  | 'simple_machines'
  | 'wave_motion'
  | 'optics_lenses'
  | 'reflection_refraction'
  | 'electric_circuits'
  | 'magnetism'
  | 'em_induction';

export interface PhysicsSimulationResult {
  experimentId: PhysicsExperimentId;
  metrics: { label: string; value: string; unit: string }[];
  series: { x: number; y: number }[];
  summary: string;
}

export function runPhysicsSimulation(
  experimentId: PhysicsExperimentId,
  params: Record<string, number>
): PhysicsSimulationResult {
  const g = params.gravity ?? 9.81;

  switch (experimentId) {
    case 'newtons_laws': {
      const force = params.force ?? 50;
      const mass = Math.max(0.1, params.mass ?? 10);
      const acc = force / mass;
      const series = Array.from({ length: 11 }, (_, t) => ({
        x: t,
        y: Number((0.5 * acc * t * t).toFixed(2)),
      }));
      return {
        experimentId,
        metrics: [
          { label: 'Acceleration (a = F/m)', value: acc.toFixed(2), unit: 'm/s²' },
          { label: 'Velocity at t=5s', value: (acc * 5).toFixed(2), unit: 'm/s' },
          { label: 'Momentum at t=5s', value: (mass * acc * 5).toFixed(2), unit: 'kg·m/s' },
        ],
        series,
        summary: `A ${force} N net force on a ${mass} kg mass produces ${acc.toFixed(2)} m/s² acceleration.`,
      };
    }

    case 'projectile_motion': {
      const v0 = Math.max(1, params.velocity ?? 30);
      const angleDeg = Math.max(1, Math.min(89, params.angle ?? 45));
      const rad = (angleDeg * Math.PI) / 180;
      const vx = v0 * Math.cos(rad);
      const vy = v0 * Math.sin(rad);
      const tFlight = (2 * vy) / g;
      const maxH = (vy * vy) / (2 * g);
      const range = vx * tFlight;
      const series = Array.from({ length: 13 }, (_, i) => {
        const t = (tFlight * i) / 12;
        return {
          x: Number((vx * t).toFixed(2)),
          y: Number(Math.max(0, vy * t - 0.5 * g * t * t).toFixed(2)),
        };
      });
      return {
        experimentId,
        metrics: [
          { label: 'Max Height', value: maxH.toFixed(2), unit: 'm' },
          { label: 'Horizontal Range', value: range.toFixed(2), unit: 'm' },
          { label: 'Time of Flight', value: tFlight.toFixed(2), unit: 's' },
        ],
        series,
        summary: `Launched at ${v0} m/s and ${angleDeg}°, reaching ${maxH.toFixed(1)} m height and ${range.toFixed(1)} m range.`,
      };
    }

    case 'gravity': {
      const height = Math.max(1, params.height ?? 100);
      const tFall = Math.sqrt((2 * height) / g);
      const impactV = g * tFall;
      const series = Array.from({ length: 11 }, (_, i) => {
        const t = (tFall * i) / 10;
        return {
          x: Number(t.toFixed(2)),
          y: Number(Math.max(0, height - 0.5 * g * t * t).toFixed(2)),
        };
      });
      return {
        experimentId,
        metrics: [
          { label: 'Free-Fall Time', value: tFall.toFixed(2), unit: 's' },
          { label: 'Impact Velocity', value: impactV.toFixed(2), unit: 'm/s' },
          { label: 'Gravitational Field', value: g.toFixed(2), unit: 'm/s²' },
        ],
        series,
        summary: `Dropping from ${height} m under g=${g} m/s² takes ${tFall.toFixed(2)} s.`,
      };
    }

    case 'friction': {
      const mass = Math.max(0.5, params.mass ?? 10);
      const mu = Math.max(0, Math.min(1.5, params.mu ?? 0.3));
      const applied = params.force ?? 40;
      const normal = mass * g;
      const fMax = mu * normal;
      const net = Math.max(0, applied - fMax);
      const acc = net / mass;
      const series = Array.from({ length: 10 }, (_, t) => ({
        x: t,
        y: Number((acc * t).toFixed(2)),
      }));
      return {
        experimentId,
        metrics: [
          { label: 'Normal Force', value: normal.toFixed(2), unit: 'N' },
          { label: 'Max Friction Force', value: fMax.toFixed(2), unit: 'N' },
          { label: 'Net Acceleration', value: acc.toFixed(2), unit: 'm/s²' },
        ],
        series,
        summary:
          applied <= fMax
            ? `Applied force (${applied} N) does not overcome friction (${fMax.toFixed(1)} N); block remains stationary.`
            : `Net force ${net.toFixed(1)} N accelerates block at ${acc.toFixed(2)} m/s².`,
      };
    }

    case 'work_energy': {
      const mass = Math.max(0.5, params.mass ?? 5);
      const velocity = Math.max(0, params.velocity ?? 12);
      const height = Math.max(0, params.height ?? 10);
      const ke = 0.5 * mass * velocity * velocity;
      const pe = mass * g * height;
      const total = ke + pe;
      const series = Array.from({ length: 11 }, (_, i) => {
        const frac = i / 10;
        return { x: Number((height * (1 - frac)).toFixed(1)), y: Number((pe * (1 - frac) + ke * frac).toFixed(1)) };
      });
      return {
        experimentId,
        metrics: [
          { label: 'Kinetic Energy', value: ke.toFixed(2), unit: 'J' },
          { label: 'Potential Energy', value: pe.toFixed(2), unit: 'J' },
          { label: 'Total Mechanical E', value: total.toFixed(2), unit: 'J' },
        ],
        series,
        summary: `Total mechanical energy conserved at ${total.toFixed(1)} J (KE=${ke.toFixed(1)} J, PE=${pe.toFixed(1)} J).`,
      };
    }

    case 'simple_machines': {
      const effortArm = Math.max(0.1, params.effortArm ?? 4);
      const loadArm = Math.max(0.1, params.loadArm ?? 1);
      const load = Math.max(1, params.load ?? 200);
      const ma = effortArm / loadArm;
      const effort = load / ma;
      const series = Array.from({ length: 8 }, (_, i) => ({
        x: i + 1,
        y: Number((load / ((i + 1) / loadArm)).toFixed(1)),
      }));
      return {
        experimentId,
        metrics: [
          { label: 'Mechanical Advantage', value: ma.toFixed(2), unit: 'x' },
          { label: 'Required Effort', value: effort.toFixed(2), unit: 'N' },
          { label: 'Load Force', value: load.toFixed(1), unit: 'N' },
        ],
        series,
        summary: `Lever with ${ma.toFixed(2)}x mechanical advantage lifts ${load} N using ${effort.toFixed(1)} N effort.`,
      };
    }

    case 'wave_motion': {
      const amp = Math.max(0.1, params.amplitude ?? 2);
      const freq = Math.max(0.1, params.frequency ?? 2);
      const wavelength = Math.max(0.2, params.wavelength ?? 4);
      const speed = freq * wavelength;
      const series = Array.from({ length: 25 }, (_, i) => {
        const x = i * 0.5;
        return { x, y: Number((amp * Math.sin((2 * Math.PI * x) / wavelength)).toFixed(2)) };
      });
      return {
        experimentId,
        metrics: [
          { label: 'Wave Speed (v = fλ)', value: speed.toFixed(2), unit: 'm/s' },
          { label: 'Period (T = 1/f)', value: (1 / freq).toFixed(3), unit: 's' },
          { label: 'Amplitude', value: amp.toFixed(2), unit: 'm' },
        ],
        series,
        summary: `Wave propagates at ${speed.toFixed(2)} m/s with period ${(1 / freq).toFixed(2)} s.`,
      };
    }

    case 'optics_lenses': {
      const f = params.focalLength ?? 15;
      const u = -Math.max(1, Math.abs(params.objectDistance ?? 30));
      const invV = 1 / f + 1 / u;
      const v = Math.abs(invV) < 1e-6 ? 9999 : 1 / invV;
      const mag = v / u;
      const series = [
        { x: u, y: 5 },
        { x: 0, y: 5 },
        { x: v, y: Number((5 * mag).toFixed(2)) },
      ];
      return {
        experimentId,
        metrics: [
          { label: 'Image Distance (v)', value: v.toFixed(2), unit: 'cm' },
          { label: 'Magnification (m)', value: mag.toFixed(2), unit: 'x' },
          { label: 'Image Nature', value: v > 0 ? 'Real & Inverted' : 'Virtual & Erect', unit: '' },
        ],
        series,
        summary: `Thin lens (f=${f} cm) forms an image at v=${v.toFixed(1)} cm with magnification ${mag.toFixed(2)}x.`,
      };
    }

    case 'reflection_refraction': {
      const thetaI = Math.max(0, Math.min(89, params.angle ?? 30));
      const n1 = Math.max(1, params.n1 ?? 1.0);
      const n2 = Math.max(1, params.n2 ?? 1.5);
      const sinR = (n1 * Math.sin((thetaI * Math.PI) / 180)) / n2;
      const tir = sinR > 1;
      const thetaR = tir ? thetaI : (Math.asin(sinR) * 180) / Math.PI;
      const series = [
        { x: -10, y: 10 },
        { x: 0, y: 0 },
        { x: tir ? 10 : 8, y: tir ? 10 : -8 },
      ];
      return {
        experimentId,
        metrics: [
          { label: 'Angle of Reflection', value: thetaI.toFixed(1), unit: '°' },
          { label: 'Refracted Angle', value: tir ? 'Total Internal Reflection' : thetaR.toFixed(2), unit: tir ? '' : '°' },
          { label: 'Refractive Ratio n2/n1', value: (n2 / n1).toFixed(2), unit: '' },
        ],
        series,
        summary: tir
          ? `Total internal reflection occurs at ${thetaI}° (n1=${n1} > n2=${n2}).`
          : `Snell's Law gives refracted angle ${thetaR.toFixed(2)}° for incident ${thetaI}°.`,
      };
    }

    case 'electric_circuits': {
      const v = Math.max(0, params.voltage ?? 12);
      const r = Math.max(0.1, params.resistance ?? 100);
      const i = v / r;
      const power = v * i;
      const series = Array.from({ length: 6 }, (_, idx) => ({
        x: idx * 3,
        y: Number(((idx * 3) / r * 1000).toFixed(2)),
      }));
      return {
        experimentId,
        metrics: [
          { label: 'Current (I = V/R)', value: (i * 1000).toFixed(2), unit: 'mA' },
          { label: 'Power (P = VI)', value: power.toFixed(3), unit: 'W' },
          { label: 'Resistance', value: r.toFixed(1), unit: 'Ω' },
        ],
        series,
        summary: `Ohm's Law: ${v} V across ${r} Ω drives ${(i * 1000).toFixed(2)} mA (${power.toFixed(2)} W).`,
      };
    }

    case 'magnetism': {
      const current = params.current ?? 5;
      const radius = Math.max(0.01, params.radius ?? 0.05);
      const mu0 = 4 * Math.PI * 1e-7;
      const bField = (mu0 * current) / (2 * Math.PI * radius);
      const series = Array.from({ length: 10 }, (_, idx) => {
        const dist = 0.01 * (idx + 1);
        return { x: Number((dist * 100).toFixed(1)), y: Number((((mu0 * current) / (2 * Math.PI * dist)) * 1e6).toFixed(2)) };
      });
      return {
        experimentId,
        metrics: [
          { label: 'Magnetic Field (B)', value: (bField * 1e6).toFixed(2), unit: 'µT' },
          { label: 'Wire Current', value: current.toFixed(1), unit: 'A' },
          { label: 'Radial Distance', value: (radius * 100).toFixed(1), unit: 'cm' },
        ],
        series,
        summary: `A ${current} A straight conductor produces ${(bField * 1e6).toFixed(2)} µT at ${(radius * 100).toFixed(1)} cm.`,
      };
    }

    case 'em_induction': {
      const turns = Math.max(1, params.turns ?? 100);
      const dPhiDt = params.fluxRate ?? 0.05;
      const resistance = Math.max(0.1, params.resistance ?? 10);
      const emf = turns * dPhiDt;
      const inducedI = emf / resistance;
      const series = Array.from({ length: 10 }, (_, n) => ({
        x: (n + 1) * 20,
        y: Number(((n + 1) * 20 * dPhiDt).toFixed(2)),
      }));
      return {
        experimentId,
        metrics: [
          { label: 'Induced EMF (-N dΦ/dt)', value: emf.toFixed(2), unit: 'V' },
          { label: 'Induced Current', value: (inducedI * 1000).toFixed(1), unit: 'mA' },
          { label: 'Coil Turns (N)', value: String(turns), unit: 'turns' },
        ],
        series,
        summary: `Faraday's Law: ${turns} turns with flux rate ${dPhiDt} Wb/s induce ${emf.toFixed(2)} V.`,
      };
    }
  }
}

// ---------------------------------------------------------------------------
// 2. CHEMISTRY EQUATION BALANCER & MODELS
// ---------------------------------------------------------------------------
const KNOWN_BALANCED_EQUATIONS: Record<string, { balanced: string; type: string }> = {
  'h2+o2->h2o': { balanced: '2H₂ + O₂ → 2H₂O', type: 'Combination / Synthesis' },
  'fe+o2->fe2o3': { balanced: '4Fe + 3O₂ → 2Fe₂O₃', type: 'Combination / Redox' },
  'ch4+o2->co2+h2o': { balanced: 'CH₄ + 2O₂ → CO₂ + 2H₂O', type: 'Combustion' },
  'n2+h2->nh3': { balanced: 'N₂ + 3H₂ → 2NH₃', type: 'Combination (Haber Process)' },
  'caco3->cao+co2': { balanced: 'CaCO₃ → CaO + CO₂', type: 'Thermal Decomposition' },
  'zn+hcl->zncl2+h2': { balanced: 'Zn + 2HCl → ZnCl₂ + H₂', type: 'Single Displacement' },
  'naoh+hcl->nacl+h2o': { balanced: 'NaOH + HCl → NaCl + H₂O', type: 'Neutralization (Double Displacement)' },
  'agcl->ag+cl2': { balanced: '2AgCl → 2Ag + Cl₂', type: 'Photolytic Decomposition' },
};

export function balanceChemicalEquation(rawInput: string): {
  balanced: string;
  reactionType: string;
  verified: boolean;
} {
  const normalized = rawInput.replace(/\s+/g, '').replace('=', '->').toLowerCase();
  const match = KNOWN_BALANCED_EQUATIONS[normalized];
  if (match) {
    return { balanced: match.balanced, reactionType: match.type, verified: true };
  }
  return {
    balanced: `Equation "${rawInput.trim()}" is not in the verified stoichiometry table yet. Try H2 + O2 -> H2O, CH4 + O2 -> CO2 + H2O, N2 + H2 -> NH3, or NaOH + HCl -> NaCl + H2O.`,
    reactionType: 'Unverified Custom Input',
    verified: false,
  };
}

// ---------------------------------------------------------------------------
// 3. ELECTRONICS & ELECTRICAL ENGINEERING CIRCUIT SOLVER
// ---------------------------------------------------------------------------
export type CircuitComponentType =
  | 'battery'
  | 'dc_source'
  | 'resistor'
  | 'led'
  | 'capacitor'
  | 'switch'
  | 'diode'
  | 'transistor'
  | 'motor'
  | 'sensor'
  | 'multimeter'
  | 'voltmeter'
  | 'ammeter'
  | 'breadboard';

export interface CircuitComponent {
  id: string;
  type: CircuitComponentType;
  label: string;
  x: number;
  y: number;
  rotation?: number;
  voltage?: number; // Volts (for battery / dc_source)
  resistance?: number; // Ohms (for resistor / motor / sensor)
  capacitanceUf?: number; // uF (for capacitor)
  closed?: boolean; // for switch
  forwardBias?: boolean; // for diode / led
}

export interface CircuitWire {
  id: string;
  fromId: string;
  toId: string;
}

export interface CircuitSimulationResult {
  valid: boolean;
  closedLoop: boolean;
  errors: string[];
  warnings: string[];
  supplyVoltage: number;
  totalResistanceOhms: number;
  totalCurrentMa: number;
  powerWatts: number;
  ledLit: boolean;
  ledOverloaded: boolean;
  motorSpinning: boolean;
  nodeReadings: { componentId: string; label: string; voltageDrop: number; currentMa: number }[];
}

export function solveCircuit(
  components: CircuitComponent[],
  wires: CircuitWire[]
): CircuitSimulationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const source = components.find((c) => c.type === 'battery' || c.type === 'dc_source');
  if (!source) {
    return {
      valid: false,
      closedLoop: false,
      errors: ['No power source found. Add a Battery or DC Power Source to power the circuit.'],
      warnings: [],
      supplyVoltage: 0,
      totalResistanceOhms: 0,
      totalCurrentMa: 0,
      powerWatts: 0,
      ledLit: false,
      ledOverloaded: false,
      motorSpinning: false,
      nodeReadings: [],
    };
  }

  const supplyV = Math.max(0, source.voltage ?? 9);

  // Build adjacency graph of connected components (ignoring breadboard/meter passive labels)
  const adj = new Map<string, string[]>();
  for (const c of components) adj.set(c.id, []);
  for (const w of wires) {
    if (adj.has(w.fromId) && adj.has(w.toId) && w.fromId !== w.toId) {
      adj.get(w.fromId)!.push(w.toId);
      adj.get(w.toId)!.push(w.fromId);
    }
  }

  // Check if there is a closed cycle containing the power source
  const visited = new Set<string>();
  const pathComponents = new Set<string>();

  function dfsCycle(curr: string, parent: string | null, depth: number): boolean {
    visited.add(curr);
    pathComponents.add(curr);
    for (const nxt of adj.get(curr) ?? []) {
      if (nxt === parent) continue;
      if (nxt === source!.id && depth >= 1) {
        return true;
      }
      if (!visited.has(nxt)) {
        if (dfsCycle(nxt, curr, depth + 1)) return true;
      }
    }
    pathComponents.delete(curr);
    return false;
  }

  const closedLoop = dfsCycle(source.id, null, 0);

  if (!closedLoop) {
    return {
      valid: false,
      closedLoop: false,
      errors: [
        'Open / Disconnected Circuit: Connect components in a complete closed loop back to the power source.',
      ],
      warnings: [],
      supplyVoltage: supplyV,
      totalResistanceOhms: Infinity,
      totalCurrentMa: 0,
      powerWatts: 0,
      ledLit: false,
      ledOverloaded: false,
      motorSpinning: false,
      nodeReadings: [],
    };
  }

  const activeLoopComps = components.filter((c) => pathComponents.has(c.id));

  const openSwitch = activeLoopComps.find((c) => c.type === 'switch' && c.closed === false);
  if (openSwitch) {
    return {
      valid: true,
      closedLoop: false,
      errors: [],
      warnings: [`Switch "${openSwitch.label}" is OPEN — current cannot flow until closed.`],
      supplyVoltage: supplyV,
      totalResistanceOhms: Infinity,
      totalCurrentMa: 0,
      powerWatts: 0,
      ledLit: false,
      ledOverloaded: false,
      motorSpinning: false,
      nodeReadings: [],
    };
  }

  const reverseDiode = activeLoopComps.find(
    (c) => (c.type === 'diode' || c.type === 'led') && c.forwardBias === false
  );
  if (reverseDiode) {
    return {
      valid: true,
      closedLoop: true,
      errors: [`"${reverseDiode.label}" is reverse-biased, blocking DC current flow.`],
      warnings: [],
      supplyVoltage: supplyV,
      totalResistanceOhms: Infinity,
      totalCurrentMa: 0,
      powerWatts: 0,
      ledLit: false,
      ledOverloaded: false,
      motorSpinning: false,
      nodeReadings: [],
    };
  }

  // Sum effective resistance and LED/diode forward voltage drops
  let totalResistance = 0;
  let forwardDrop = 0;

  for (const c of activeLoopComps) {
    if (c.type === 'resistor') totalResistance += Math.max(1, c.resistance ?? 220);
    else if (c.type === 'motor') totalResistance += Math.max(5, c.resistance ?? 40);
    else if (c.type === 'sensor') totalResistance += Math.max(10, c.resistance ?? 100);
    else if (c.type === 'led') {
      forwardDrop += 2.0;
      totalResistance += 15;
    } else if (c.type === 'diode') {
      forwardDrop += 0.7;
    }
  }

  if (totalResistance === 0) {
    errors.push(
      'SHORT CIRCUIT DETECTED: Zero resistance across power source! Add a resistor or load component.'
    );
    return {
      valid: false,
      closedLoop: true,
      errors,
      warnings,
      supplyVoltage: supplyV,
      totalResistanceOhms: 0,
      totalCurrentMa: 0,
      powerWatts: 0,
      ledLit: false,
      ledOverloaded: false,
      motorSpinning: false,
      nodeReadings: [],
    };
  }

  const effectiveV = Math.max(0, supplyV - forwardDrop);
  const currentAmps = effectiveV / totalResistance;
  const currentMa = currentAmps * 1000;
  const powerWatts = supplyV * currentAmps;

  const hasLed = activeLoopComps.some((c) => c.type === 'led');
  const hasMotor = activeLoopComps.some((c) => c.type === 'motor');
  const ledOverloaded = hasLed && currentMa > 30;
  const ledLit = hasLed && currentMa >= 2 && !ledOverloaded;
  const motorSpinning = hasMotor && currentMa >= 20;

  if (ledOverloaded) {
    warnings.push(
      `LED Overcurrent (${currentMa.toFixed(1)} mA > 30 mA max): Increase resistor value to protect the LED!`
    );
  } else if (hasLed && currentMa < 2) {
    warnings.push(`Current (${currentMa.toFixed(2)} mA) is too low to visibly light the LED.`);
  }

  const nodeReadings = activeLoopComps
    .filter((c) => c.type !== 'battery' && c.type !== 'dc_source')
    .map((c) => {
      const drop =
        c.type === 'led'
          ? Math.min(supplyV, 2.0 + currentAmps * 15)
          : c.type === 'diode'
            ? 0.7
            : currentAmps * (c.resistance ?? 0);
      return {
        componentId: c.id,
        label: c.label,
        voltageDrop: Number(drop.toFixed(2)),
        currentMa: Number(currentMa.toFixed(2)),
      };
    });

  return {
    valid: true,
    closedLoop: true,
    errors,
    warnings,
    supplyVoltage: supplyV,
    totalResistanceOhms: Number(totalResistance.toFixed(2)),
    totalCurrentMa: Number(currentMa.toFixed(2)),
    powerWatts: Number(powerWatts.toFixed(3)),
    ledLit,
    ledOverloaded,
    motorSpinning,
    nodeReadings,
  };
}

// ---------------------------------------------------------------------------
// 4. ROBOTICS & AUTOMATION 2D KINEMATICS SIMULATOR
// ---------------------------------------------------------------------------
export interface RoboticsConfig {
  leftMotorSpeed: number; // -100 to 100
  rightMotorSpeed: number; // -100 to 100
  servoAngle: number; // 0 to 180
  obstacleDistanceCm: number;
  lineFollowMode: boolean;
  avoidObstacleMode: boolean;
  steps?: number;
}

export interface RoboticsSimulationResult {
  trajectory: { x: number; y: number; headingDeg: number }[];
  sensorReadings: { ultrasonicCm: number; lineSensor: string; servoDeg: number };
  actionsTaken: string[];
  challengePassed: boolean;
}

export function runRoboticsSimulation(cfg: RoboticsConfig): RoboticsSimulationResult {
  const steps = Math.max(5, Math.min(20, cfg.steps ?? 10));
  let x = 30;
  let y = 110;
  let headingDeg = 0;
  const trajectory: { x: number; y: number; headingDeg: number }[] = [{ x, y, headingDeg }];
  const actionsTaken: string[] = [];

  for (let i = 0; i < steps; i++) {
    let l = cfg.leftMotorSpeed;
    let r = cfg.rightMotorSpeed;

    if (cfg.avoidObstacleMode && cfg.obstacleDistanceCm < 25 && i >= 3 && i <= 5) {
      l = 60;
      r = -40;
      if (i === 3) actionsTaken.push('Ultrasonic sensor detected obstacle < 25cm → Turning right.');
    } else if (cfg.lineFollowMode) {
      const wave = Math.sin(i * 0.6) * 20;
      l = 65 + wave;
      r = 65 - wave;
      if (i === 0) actionsTaken.push('IR Line Sensor active → Differential PID steering engaged.');
    }

    const linearV = ((l + r) / 2) * 0.18;
    const angularDelta = (l - r) * 0.35;
    headingDeg += angularDelta;
    const rad = (headingDeg * Math.PI) / 180;
    x = Math.max(10, Math.min(290, x + linearV * Math.cos(rad)));
    y = Math.max(10, Math.min(190, y + linearV * Math.sin(rad)));
    trajectory.push({
      x: Number(x.toFixed(1)),
      y: Number(y.toFixed(1)),
      headingDeg: Number(headingDeg.toFixed(1)),
    });
  }

  return {
    trajectory,
    sensorReadings: {
      ultrasonicCm: cfg.obstacleDistanceCm,
      lineSensor: cfg.lineFollowMode ? 'TRACK_LOCKED' : 'IDLE',
      servoDeg: cfg.servoAngle,
    },
    actionsTaken:
      actionsTaken.length > 0
        ? actionsTaken
        : [`Executed ${steps} kinematics steps (L=${cfg.leftMotorSpeed}%, R=${cfg.rightMotorSpeed}%).`],
    challengePassed: x > 140,
  };
}

// ---------------------------------------------------------------------------
// 5. ISOLATED CODING LAB EXECUTION SANDBOX
// ---------------------------------------------------------------------------
export type SupportedLanguage = 'python' | 'javascript' | 'html' | 'css' | 'c' | 'cpp';

export interface CodeExecutionResult {
  supported: boolean;
  language: SupportedLanguage;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  executionMs: number;
  previewHtml?: string;
}

export async function executeStudentCode(
  language: SupportedLanguage,
  code: string
): Promise<CodeExecutionResult> {
  const start = Date.now();

  if (language === 'c' || language === 'cpp') {
    return {
      supported: false,
      language,
      stdout: '',
      stderr: `${language.toUpperCase()} execution is unavailable: no gcc/g++ compiler is installed in this server environment. You can still write, format, and save ${language.toUpperCase()} projects.`,
      timedOut: false,
      executionMs: Date.now() - start,
    };
  }

  if (language === 'html' || language === 'css') {
    const previewHtml =
      language === 'html'
        ? code
        : `<!DOCTYPE html><html><head><style>${code}</style></head><body><div class="preview-card"><h2>CSS Preview</h2><p>Styled by OBITO Coding Lab</p></div></body></html>`;
    return {
      supported: true,
      language,
      stdout: 'Rendered HTML/CSS live preview successfully.',
      stderr: '',
      timedOut: false,
      executionMs: Date.now() - start,
      previewHtml,
    };
  }

  if (language === 'javascript') {
    const logs: string[] = [];
    const sandbox = {
      console: {
        log: (...args: unknown[]) => logs.push(args.map((a) => String(a)).join(' ')),
        error: (...args: unknown[]) => logs.push(`ERROR: ${args.map((a) => String(a)).join(' ')}`),
      },
      Math,
      JSON,
      Array,
      Object,
      Number,
      String,
      Boolean,
    };

    try {
      const script = new vm.Script(code);
      const context = vm.createContext(sandbox);
      script.runInContext(context, { timeout: 1500 });
      return {
        supported: true,
        language,
        stdout: logs.join('\n') || '(Program finished with no console output)',
        stderr: '',
        timedOut: false,
        executionMs: Date.now() - start,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        supported: true,
        language,
        stdout: logs.join('\n'),
        stderr: msg,
        timedOut: msg.toLowerCase().includes('timed out'),
        executionMs: Date.now() - start,
      };
    }
  }

  // Python isolated execution (python -I in temp dir, blocked system/network modules)
  const forbidden = /\b(subprocess|socket|urllib|http\.client|os\.system|os\.popen|shutil)\b/;
  if (forbidden.test(code)) {
    return {
      supported: true,
      language: 'python',
      stdout: '',
      stderr: 'Security Sandbox Restriction: System/network modules (subprocess, socket, urllib, os.system) are blocked in student labs.',
      timedOut: false,
      executionMs: Date.now() - start,
    };
  }

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'obito-py-'));
  const filePath = path.join(tmpDir, 'main.py');
  await fs.writeFile(filePath, code, 'utf8');

  return new Promise<CodeExecutionResult>((resolve) => {
    const child = spawn('python', ['-I', filePath], {
      cwd: tmpDir,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });

    let stdout = '';
    let stderr = '';
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, 2500);

    child.stdout.on('data', (chunk: Buffer) => {
      if (stdout.length < 16384) stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk: Buffer) => {
      if (stderr.length < 16384) stderr += chunk.toString('utf8');
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      void fs.rm(tmpDir, { recursive: true, force: true });
      resolve({
        supported: false,
        language: 'python',
        stdout: '',
        stderr: `Python runtime error: ${err.message}`,
        timedOut: false,
        executionMs: Date.now() - start,
      });
    });

    child.on('close', () => {
      clearTimeout(timer);
      void fs.rm(tmpDir, { recursive: true, force: true });
      resolve({
        supported: true,
        language: 'python',
        stdout: stdout.trim() || (stderr ? '' : '(Program finished with no output)'),
        stderr: timedOut ? 'Execution timed out after 2500ms.' : stderr.trim(),
        timedOut,
        executionMs: Date.now() - start,
      });
    });
  });
}
