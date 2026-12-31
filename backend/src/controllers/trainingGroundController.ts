import type { NextFunction, Response } from 'express';
import { z } from 'zod';

import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import { AiProviderError } from '../services/aiProviderService';
import {
  askLabAiAssistant,
  deleteLabProject,
  duplicateLabProject,
  executeChemistryBalance,
  executeCircuitSimulation,
  executeCodingSandbox,
  executePhysics,
  executeRoboticsSimulation,
  getTrainingGroundWorkspace,
  saveLabProject,
} from '../services/trainingGroundService';

function resolveOwnerKey(req: AuthenticatedRequest): string {
  return req.auth?.user.id ?? 'default';
}

const physicsSchema = z.object({
  experimentId: z.enum([
    'newtons_laws',
    'projectile_motion',
    'gravity',
    'friction',
    'work_energy',
    'simple_machines',
    'wave_motion',
    'optics_lenses',
    'reflection_refraction',
    'electric_circuits',
    'magnetism',
    'em_induction',
  ]),
  params: z.record(z.string(), z.number()),
});

const chemistryBalanceSchema = z.object({
  equation: z.string().min(3).max(200),
});

const circuitSchema = z.object({
  components: z.array(
    z.object({
      id: z.string(),
      type: z.enum([
        'battery',
        'dc_source',
        'resistor',
        'led',
        'capacitor',
        'switch',
        'diode',
        'transistor',
        'motor',
        'sensor',
        'multimeter',
        'voltmeter',
        'ammeter',
        'breadboard',
      ]),
      label: z.string(),
      x: z.number(),
      y: z.number(),
      rotation: z.number().optional(),
      voltage: z.number().optional(),
      resistance: z.number().optional(),
      capacitanceUf: z.number().optional(),
      closed: z.boolean().optional(),
      forwardBias: z.boolean().optional(),
    })
  ),
  wires: z.array(
    z.object({
      id: z.string(),
      fromId: z.string(),
      toId: z.string(),
    })
  ),
});

const roboticsSchema = z.object({
  leftMotorSpeed: z.number().min(-100).max(100),
  rightMotorSpeed: z.number().min(-100).max(100),
  servoAngle: z.number().min(0).max(180),
  obstacleDistanceCm: z.number().min(1).max(300),
  lineFollowMode: z.boolean(),
  avoidObstacleMode: z.boolean(),
  steps: z.number().int().min(5).max(20).optional(),
});

const codeRunSchema = z.object({
  language: z.enum(['python', 'javascript', 'html', 'css', 'c', 'cpp']),
  code: z.string().max(20000),
});

const saveProjectSchema = z.object({
  id: z.string().optional(),
  labType: z.enum(['physics', 'chemistry', 'biology', 'electronics', 'robotics', 'coding']),
  title: z.string().trim().min(1).max(200),
  subject: z.string().trim().min(1).max(80),
  difficultyLevel: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  experimentId: z.string().max(80).optional(),
  stateJson: z.record(z.string(), z.unknown()),
  resultsJson: z.record(z.string(), z.unknown()).optional(),
  reportText: z.string().max(5000).optional(),
});

const aiAssistantSchema = z.object({
  labType: z.enum(['physics', 'chemistry', 'biology', 'electronics', 'robotics', 'coding']),
  experimentName: z.string().min(1).max(160),
  workspaceSummary: z.string().max(4000),
  question: z.string().min(1).max(1000),
});

export function getLabsWorkspaceHandler(req: AuthenticatedRequest, res: Response): void {
  res.json(getTrainingGroundWorkspace(resolveOwnerKey(req)));
}

export function postPhysicsRun(req: AuthenticatedRequest, res: Response): void {
  const parsed = physicsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Invalid physics parameters.' });
    return;
  }
  res.json(executePhysics(resolveOwnerKey(req), parsed.data.experimentId, parsed.data.params));
}

export function postChemistryBalance(req: AuthenticatedRequest, res: Response): void {
  const parsed = chemistryBalanceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Enter a valid chemical equation.' });
    return;
  }
  res.json(executeChemistryBalance(resolveOwnerKey(req), parsed.data.equation));
}

export function postCircuitSolve(req: AuthenticatedRequest, res: Response): void {
  const parsed = circuitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Invalid circuit configuration.' });
    return;
  }
  res.json(
    executeCircuitSimulation(resolveOwnerKey(req), parsed.data.components, parsed.data.wires)
  );
}

export function postRoboticsSimulate(req: AuthenticatedRequest, res: Response): void {
  const parsed = roboticsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Invalid robotics configuration.' });
    return;
  }
  res.json(executeRoboticsSimulation(resolveOwnerKey(req), parsed.data));
}

export async function postCodeRun(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = codeRunSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Invalid code execution payload.' });
    return;
  }
  const result = await executeCodingSandbox(
    resolveOwnerKey(req),
    parsed.data.language,
    parsed.data.code
  );
  res.json(result);
}

export function postSaveProject(req: AuthenticatedRequest, res: Response): void {
  const parsed = saveProjectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid project data.' });
    return;
  }
  const project = saveLabProject(resolveOwnerKey(req), parsed.data);
  res.status(201).json({ project });
}

export function postDuplicateProject(req: AuthenticatedRequest, res: Response): void {
  const project = duplicateLabProject(resolveOwnerKey(req), String(req.params.id));
  if (!project) {
    res.status(404).json({ message: 'Project not found.' });
    return;
  }
  res.status(201).json({ project });
}

export function removeProject(req: AuthenticatedRequest, res: Response): void {
  const ok = deleteLabProject(resolveOwnerKey(req), String(req.params.id));
  if (!ok) {
    res.status(404).json({ message: 'Project not found.' });
    return;
  }
  res.json({ message: 'Project deleted.' });
}

export async function postAiLabAssistant(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = aiAssistantSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid AI lab request.' });
      return;
    }
    const result = await askLabAiAssistant(parsed.data);
    res.json(result);
  } catch (err) {
    if (err instanceof AiProviderError) {
      res.status(err.status).json({ message: err.message, code: err.code });
      return;
    }
    next(err);
  }
}
