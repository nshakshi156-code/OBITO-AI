import crypto from 'crypto';

import { AiProviderError, generateAiResponse } from './aiProviderService';
import { awardProgressionEvent } from './rankEngineService';
import {
  balanceChemicalEquation,
  CircuitComponent,
  CircuitWire,
  executeStudentCode,
  PhysicsExperimentId,
  RoboticsConfig,
  runPhysicsSimulation,
  runRoboticsSimulation,
  solveCircuit,
  SupportedLanguage,
} from './labEngines';

export type LabType =
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'electronics'
  | 'robotics'
  | 'coding';

export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';

export interface LabProject {
  id: string;
  ownerKey: string;
  labType: LabType;
  title: string;
  subject: string;
  difficultyLevel: DifficultyLevel;
  experimentId: string;
  stateJson: Record<string, unknown>;
  resultsJson: Record<string, unknown>;
  reportText: string;
  createdAt: string;
  updatedAt: string;
}

export interface LabHistoryEntry {
  id: string;
  ownerKey: string;
  labType: LabType;
  experimentId: string;
  inputsJson: Record<string, unknown>;
  outputsJson: Record<string, unknown>;
  ranAt: string;
}

const projectsStore = new Map<string, LabProject[]>();
const historyStore = new Map<string, LabHistoryEntry[]>();

function getOwnerProjects(ownerKey: string): LabProject[] {
  let list = projectsStore.get(ownerKey);
  if (!list) {
    list = [];
    projectsStore.set(ownerKey, list);
  }
  return list;
}

function getOwnerHistory(ownerKey: string): LabHistoryEntry[] {
  let list = historyStore.get(ownerKey);
  if (!list) {
    list = [];
    historyStore.set(ownerKey, list);
  }
  return list;
}

export function recordLabRun(
  ownerKey: string,
  labType: LabType,
  experimentId: string,
  inputsJson: Record<string, unknown>,
  outputsJson: Record<string, unknown>
): LabHistoryEntry {
  const entry: LabHistoryEntry = {
    id: crypto.randomUUID(),
    ownerKey,
    labType,
    experimentId,
    inputsJson,
    outputsJson,
    ranAt: new Date().toISOString(),
  };
  const list = getOwnerHistory(ownerKey);
  list.unshift(entry);
  if (list.length > 40) list.pop();
  void awardProgressionEvent(ownerKey, {
    idempotencyKey: `lab:${labType}:${experimentId}`,
    sourceModule: 'training-ground',
    activityType: `lab_${labType}`,
    xpAmount: 35,
    description: `Completed ${labType} lab experiment: ${experimentId}`,
  });
  return entry;
}

export function getTrainingGroundWorkspace(ownerKey: string) {
  return {
    projects: getOwnerProjects(ownerKey),
    history: getOwnerHistory(ownerKey),
    supportedRuntimes: {
      javascript: true,
      python: true,
      html: true,
      css: true,
      c: false,
      cpp: false,
    },
  };
}

export function saveLabProject(
  ownerKey: string,
  input: {
    id?: string;
    labType: LabType;
    title: string;
    subject: string;
    difficultyLevel?: DifficultyLevel;
    experimentId?: string;
    stateJson: Record<string, unknown>;
    resultsJson?: Record<string, unknown>;
    reportText?: string;
  }
): LabProject {
  const projects = getOwnerProjects(ownerKey);
  const now = new Date().toISOString();

  if (input.id) {
    const existing = projects.find((p) => p.id === input.id);
    if (existing) {
      existing.title = input.title.trim();
      existing.subject = input.subject.trim();
      existing.difficultyLevel = input.difficultyLevel ?? existing.difficultyLevel;
      existing.experimentId = input.experimentId ?? existing.experimentId;
      existing.stateJson = input.stateJson;
      existing.resultsJson = input.resultsJson ?? existing.resultsJson;
      existing.reportText = input.reportText ?? existing.reportText;
      existing.updatedAt = now;
      return existing;
    }
  }

  const created: LabProject = {
    id: crypto.randomUUID(),
    ownerKey,
    labType: input.labType,
    title: input.title.trim(),
    subject: input.subject.trim(),
    difficultyLevel: input.difficultyLevel ?? 'beginner',
    experimentId: input.experimentId ?? '',
    stateJson: input.stateJson,
    resultsJson: input.resultsJson ?? {},
    reportText: input.reportText ?? '',
    createdAt: now,
    updatedAt: now,
  };
  projects.unshift(created);
  return created;
}

export function duplicateLabProject(ownerKey: string, projectId: string): LabProject | null {
  const projects = getOwnerProjects(ownerKey);
  const source = projects.find((p) => p.id === projectId);
  if (!source) return null;
  const now = new Date().toISOString();
  const copy: LabProject = {
    ...source,
    id: crypto.randomUUID(),
    title: `${source.title} (Copy)`,
    createdAt: now,
    updatedAt: now,
  };
  projects.unshift(copy);
  return copy;
}

export function deleteLabProject(ownerKey: string, projectId: string): boolean {
  const projects = getOwnerProjects(ownerKey);
  const idx = projects.findIndex((p) => p.id === projectId);
  if (idx === -1) return false;
  projects.splice(idx, 1);
  return true;
}

export function executePhysics(
  ownerKey: string,
  experimentId: PhysicsExperimentId,
  params: Record<string, number>
) {
  const result = runPhysicsSimulation(experimentId, params);
  recordLabRun(ownerKey, 'physics', experimentId, params, result as unknown as Record<string, unknown>);
  return result;
}

export function executeChemistryBalance(ownerKey: string, equation: string) {
  const result = balanceChemicalEquation(equation);
  recordLabRun(ownerKey, 'chemistry', 'equation_balancer', { equation }, result);
  return result;
}

export function executeCircuitSimulation(
  ownerKey: string,
  components: CircuitComponent[],
  wires: CircuitWire[]
) {
  const result = solveCircuit(components, wires);
  recordLabRun(
    ownerKey,
    'electronics',
    'circuit_solver',
    { componentCount: components.length, wireCount: wires.length },
    result as unknown as Record<string, unknown>
  );
  return result;
}

export function executeRoboticsSimulation(ownerKey: string, config: RoboticsConfig) {
  const result = runRoboticsSimulation(config);
  recordLabRun(
    ownerKey,
    'robotics',
    'robotics_kinematics',
    config as unknown as Record<string, unknown>,
    result as unknown as Record<string, unknown>
  );
  return result;
}

export async function executeCodingSandbox(
  ownerKey: string,
  language: SupportedLanguage,
  code: string
) {
  const result = await executeStudentCode(language, code);
  recordLabRun(
    ownerKey,
    'coding',
    `code_${language}`,
    { language, codeLength: code.length },
    { supported: result.supported, timedOut: result.timedOut, hasError: Boolean(result.stderr) }
  );
  return result;
}

export async function askLabAiAssistant(input: {
  labType: LabType;
  experimentName: string;
  workspaceSummary: string;
  question: string;
}) {
  const prompt = [
    `You are Sharingan AI Lab Assistant inside OBITO AI Training Ground (${input.labType.toUpperCase()} Lab).`,
    `Active Experiment/Project: ${input.experimentName}.`,
    `Actual Workspace State & Simulation Output:`,
    input.workspaceSummary,
    `Student Request: ${input.question}`,
    `Ground your explanation strictly in the observed workspace state and simulation outputs above. Do not invent measurements.`,
  ].join('\n');

  try {
    const answer = await generateAiResponse({
      message: prompt,
      mode: 'detailed',
      language: 'English',
    });
    return { answer };
  } catch (err) {
    if (err instanceof AiProviderError) throw err;
    throw new AiProviderError('Unable to reach AI Lab Assistant.', 502, 'AI_LAB_ERROR');
  }
}
