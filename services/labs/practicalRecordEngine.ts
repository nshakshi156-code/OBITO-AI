export type LabMode = 'guided_practice' | 'independent' | 'practical_exam';
export type LabSubject = 'chemistry' | 'physics' | 'biology' | 'mathematics' | 'electronics' | 'robotics' | 'coding';

export interface PracticalLabRecord {
  id: string;
  lab: LabSubject;
  mode: LabMode;
  experimentTitle: string;
  objective: string;
  requiredEquipment: string[];
  procedure: string[];
  observations: string[];
  calculations: string;
  result: string;
  conclusion: string;
  scorePercent?: number;
  generatedAt: string;
}

export function generateLabRecord(input: {
  lab: LabSubject;
  mode: LabMode;
  experimentTitle: string;
  objective: string;
  requiredEquipment: string[];
  procedure: string[];
  observations: string[];
  calculations: string;
  result: string;
  conclusion: string;
  scorePercent?: number;
}): PracticalLabRecord {
  return {
    id: `labrec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    lab: input.lab,
    mode: input.mode,
    experimentTitle: input.experimentTitle.trim(),
    objective: input.objective.trim(),
    requiredEquipment: input.requiredEquipment.map((e) => e.trim()).filter(Boolean),
    procedure: input.procedure.map((p) => p.trim()).filter(Boolean),
    observations: input.observations.map((o) => o.trim()).filter(Boolean),
    calculations: input.calculations.trim(),
    result: input.result.trim(),
    conclusion: input.conclusion.trim(),
    ...(typeof input.scorePercent === 'number'
      ? { scorePercent: Math.max(0, Math.min(100, Math.round(input.scorePercent))) }
      : {}),
    generatedAt: new Date().toISOString(),
  };
}

export function scorePracticalExam(input: {
  equipmentIdentifiedCorrect: number;
  equipmentTotal: number;
  observationsRecorded: number;
  observationsRequired: number;
  vivaCorrect: number;
  vivaTotal: number;
  resultAccurate: boolean;
}) {
  const eqPct = input.equipmentTotal > 0 ? input.equipmentIdentifiedCorrect / input.equipmentTotal : 1;
  const obsPct = input.observationsRequired > 0 ? Math.min(1, input.observationsRecorded / input.observationsRequired) : 1;
  const vivaPct = input.vivaTotal > 0 ? input.vivaCorrect / input.vivaTotal : 1;
  const resScore = input.resultAccurate ? 1 : 0;

  // Transparent rubric: Equipment 20%, Observations 25%, Calculation/Result 30%, Viva 25%
  const totalPercent = Math.round((eqPct * 20) + (obsPct * 25) + (resScore * 30) + (vivaPct * 25));
  const feedback: string[] = [];
  if (eqPct < 1) feedback.push('Review equipment identification before starting the next practical.');
  if (obsPct < 1) feedback.push('Record every required observation step for complete lab documentation.');
  if (!input.resultAccurate) feedback.push('Recheck your formula substitution and SI units.');
  if (vivaPct < 1) feedback.push('Review the concept notes to strengthen your viva answers.');

  return {
    totalPercent,
    breakdown: {
      equipmentPoints: Math.round(eqPct * 20),
      observationPoints: Math.round(obsPct * 25),
      resultPoints: Math.round(resScore * 30),
      vivaPoints: Math.round(vivaPct * 25),
    },
    feedback: feedback.length > 0 ? feedback : ['Excellent practical execution and accurate scientific analysis!'],
  };
}
