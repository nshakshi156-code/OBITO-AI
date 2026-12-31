export interface BioValidationError {
  valid: false;
  error: string;
}

export interface DnaPairingResult {
  valid: true;
  template: string;
  complement: string;
  length: number;
  gcPercent: number;
  hydrogenBonds: number;
  assumptions: string;
}

const COMPLEMENT: Record<string, string> = { A: 'T', T: 'A', G: 'C', C: 'G' };

export function pairDnaStrand(rawStrand: string): DnaPairingResult | BioValidationError {
  const template = rawStrand.trim().toUpperCase();
  if (template.length === 0) {
    return { valid: false, error: 'DNA strand cannot be empty.' };
  }
  if (!/^[ATGC]+$/.test(template)) {
    return { valid: false, error: 'DNA strand may contain only A, T, G, and C bases.' };
  }
  let complement = '';
  let gcCount = 0;
  let hydrogenBonds = 0;
  for (const base of template) {
    complement += COMPLEMENT[base];
    if (base === 'G' || base === 'C') {
      gcCount += 1;
      hydrogenBonds += 3;
    } else {
      hydrogenBonds += 2;
    }
  }
  return {
    valid: true,
    template,
    complement,
    length: template.length,
    gcPercent: Number(((gcCount / template.length) * 100).toFixed(1)),
    hydrogenBonds,
    assumptions: 'Ideal Watson–Crick B-DNA pairing (A–T = 2 H-bonds, G–C = 3 H-bonds).',
  };
}

export type MonohybridGenotype = 'AA' | 'Aa' | 'aa';

export interface PunnettResult {
  valid: true;
  cells: [string, string, string, string];
  counts: Record<string, number>;
  dominantPercent: number;
  recessivePercent: number;
  assumptions: string;
}

function normalizeGenotype(a: string, b: string): string {
  return a === 'A' || b === 'A' ? (a === b ? 'AA' : 'Aa') : 'aa';
}

export function calcPunnettSquare(
  parent1: MonohybridGenotype,
  parent2: MonohybridGenotype
): PunnettResult | BioValidationError {
  const validSet = new Set(['AA', 'Aa', 'aa']);
  if (!validSet.has(parent1) || !validSet.has(parent2)) {
    return { valid: false, error: 'Parents must be AA, Aa, or aa.' };
  }
  const p1 = [parent1[0], parent1[1]];
  const p2 = [parent2[0], parent2[1]];
  const cells: [string, string, string, string] = [
    normalizeGenotype(p1[0], p2[0]),
    normalizeGenotype(p1[0], p2[1]),
    normalizeGenotype(p1[1], p2[0]),
    normalizeGenotype(p1[1], p2[1]),
  ];
  const counts: Record<string, number> = {};
  let dominant = 0;
  for (const c of cells) {
    counts[c] = (counts[c] ?? 0) + 1;
    if (c.includes('A')) dominant += 1;
  }
  return {
    valid: true,
    cells,
    counts,
    dominantPercent: (dominant / 4) * 100,
    recessivePercent: ((4 - dominant) / 4) * 100,
    assumptions: 'Complete Mendelian dominance; independent assortment; equal gamete viability.',
  };
}

export interface TrophicEnergyResult {
  valid: true;
  energyKcal: number;
  percentOfProducer: number;
  assumptions: string;
}

export function calcTrophicEnergy(
  producerKcal: number,
  trophicSteps: number
): TrophicEnergyResult | BioValidationError {
  if (!Number.isFinite(producerKcal) || producerKcal <= 0) {
    return { valid: false, error: 'Producer energy must be > 0 kcal.' };
  }
  if (!Number.isInteger(trophicSteps) || trophicSteps < 0 || trophicSteps > 4) {
    return { valid: false, error: 'Trophic step must be an integer from 0 to 4.' };
  }
  const factor = Math.pow(0.1, trophicSteps);
  return {
    valid: true,
    energyKcal: Number((producerKcal * factor).toFixed(2)),
    percentOfProducer: Number((factor * 100).toFixed(2)),
    assumptions: 'Lindeman 10% energy transfer law; idealized ecosystem model.',
  };
}

export interface FieldOfViewResult {
  valid: true;
  fovMm: number;
  fovUm: number;
  scaleBarUm: number;
  assumptions: string;
}

export function calcFieldOfView(
  magnification: number,
  base40xFovMm = 4.5
): FieldOfViewResult | BioValidationError {
  if (!Number.isFinite(magnification) || magnification < 40 || magnification > 1000) {
    return { valid: false, error: 'Magnification must be between 40× and 1000×.' };
  }
  const fovMm = (base40xFovMm * 40) / magnification;
  const fovUm = fovMm * 1000;
  return {
    valid: true,
    fovMm: Number(fovMm.toFixed(3)),
    fovUm: Math.round(fovUm),
    scaleBarUm: Math.max(10, Math.round(fovUm / 5)),
    assumptions: 'Standard 18 mm eyepiece field number (FN = 18) with 40× reference FOV of 4.5 mm.',
  };
}
