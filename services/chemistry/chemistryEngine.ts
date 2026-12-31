export interface ChemValidationError {
  valid: false;
  error: string;
}

export interface MolarityResult {
  valid: true;
  molarityM: number;
  assumptions: string;
}

export function calcMolarity(moles: number, volumeL: number): MolarityResult | ChemValidationError {
  if (!Number.isFinite(moles) || moles < 0) {
    return { valid: false, error: 'Moles (n) must be ≥ 0 mol.' };
  }
  if (!Number.isFinite(volumeL) || volumeL <= 0) {
    return { valid: false, error: 'Volume (V) must be > 0 L.' };
  }
  return {
    valid: true,
    molarityM: moles / volumeL,
    assumptions: 'Ideal dilute aqueous solution at 25°C; negligible volume change on dissolution.',
  };
}

export interface DilutionResult {
  valid: true;
  c2M: number;
  solventAddedMl: number;
  assumptions: string;
}

export function calcDilution(
  c1M: number,
  v1Ml: number,
  v2Ml: number
): DilutionResult | ChemValidationError {
  if (!Number.isFinite(c1M) || c1M < 0) {
    return { valid: false, error: 'Initial concentration C₁ must be ≥ 0 M.' };
  }
  if (!Number.isFinite(v1Ml) || v1Ml <= 0) {
    return { valid: false, error: 'Initial volume V₁ must be > 0 mL.' };
  }
  if (!Number.isFinite(v2Ml) || v2Ml < v1Ml) {
    return { valid: false, error: 'Final volume V₂ must be ≥ V₁.' };
  }
  return {
    valid: true,
    c2M: (c1M * v1Ml) / v2Ml,
    solventAddedMl: v2Ml - v1Ml,
    assumptions: 'Ideal conservation of solute moles (C₁V₁ = C₂V₂); volumes assumed additive.',
  };
}

export interface SolubilityResult {
  valid: true;
  dissolvedG: number;
  undissolvedG: number;
  saturated: boolean;
  maxDissolvableG: number;
  assumptions: string;
}

export function calcSolubility(
  soluteG: number,
  waterMl: number,
  maxSolubilityGPer100Ml = 36 // Reference: NaCl in water at 25°C (~36 g / 100 mL)
): SolubilityResult | ChemValidationError {
  if (!Number.isFinite(soluteG) || soluteG < 0) {
    return { valid: false, error: 'Solute mass must be ≥ 0 g.' };
  }
  if (!Number.isFinite(waterMl) || waterMl <= 0) {
    return { valid: false, error: 'Water volume must be > 0 mL.' };
  }
  if (!Number.isFinite(maxSolubilityGPer100Ml) || maxSolubilityGPer100Ml <= 0) {
    return { valid: false, error: 'Max solubility reference must be > 0 g/100 mL.' };
  }
  const maxDissolvableG = (maxSolubilityGPer100Ml * waterMl) / 100;
  const dissolvedG = Math.min(soluteG, maxDissolvableG);
  const undissolvedG = Math.max(0, soluteG - maxDissolvableG);
  return {
    valid: true,
    dissolvedG,
    undissolvedG,
    saturated: soluteG >= maxDissolvableG,
    maxDissolvableG,
    assumptions: `Reference aqueous salt solubility at 25°C (${maxSolubilityGPer100Ml} g / 100 mL); ideal equilibrium.`,
  };
}

export interface PhResult {
  valid: true;
  ph: number;
  poh: number;
  classification: 'Acidic' | 'Neutral' | 'Basic';
  assumptions: string;
}

export function calcPh(hConcM: number): PhResult | ChemValidationError {
  if (!Number.isFinite(hConcM) || hConcM <= 0 || hConcM > 1) {
    return { valid: false, error: '[H⁺] must be between 1e-14 and 1 M.' };
  }
  const rawPh = -Math.log10(hConcM);
  const ph = Math.max(0, Math.min(14, Number(rawPh.toFixed(2))));
  const poh = Number((14 - ph).toFixed(2));
  const classification = ph < 6.95 ? 'Acidic' : ph > 7.05 ? 'Basic' : 'Neutral';
  return {
    valid: true,
    ph,
    poh,
    classification,
    assumptions: 'Ideal aqueous solution at 25°C (Kw = 1.0 × 10⁻¹⁴).',
  };
}

export function verifyMassConservation(
  reactants: Record<string, number>,
  products: Record<string, number>
): { balanced: boolean; mismatches: string[] } {
  const elements = new Set([...Object.keys(reactants), ...Object.keys(products)]);
  const mismatches: string[] = [];
  for (const el of elements) {
    const r = reactants[el] ?? 0;
    const p = products[el] ?? 0;
    if (r !== p) {
      mismatches.push(`${el}: ${r} reactants vs ${p} products`);
    }
  }
  return { balanced: mismatches.length === 0, mismatches };
}
