import { apiRequest } from './client';

export type LabType =
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'electronics'
  | 'robotics'
  | 'coding';

export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';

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
  voltage?: number;
  resistance?: number;
  capacitanceUf?: number;
  closed?: boolean;
  forwardBias?: boolean;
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

export interface RoboticsConfig {
  leftMotorSpeed: number;
  rightMotorSpeed: number;
  servoAngle: number;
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

export interface TrainingGroundWorkspace {
  projects: LabProject[];
  history: LabHistoryEntry[];
  supportedRuntimes: Record<SupportedLanguage, boolean>;
}

export const trainingGroundService = {
  getWorkspace: (): Promise<TrainingGroundWorkspace> =>
    apiRequest<TrainingGroundWorkspace>('/labs/workspace'),

  runPhysics: (
    experimentId: PhysicsExperimentId,
    params: Record<string, number>
  ): Promise<PhysicsSimulationResult> =>
    apiRequest<PhysicsSimulationResult>('/labs/physics/run', {
      method: 'POST',
      body: { experimentId, params },
    }),

  balanceChemistryEquation: (
    equation: string
  ): Promise<{ balanced: string; reactionType: string; verified: boolean }> =>
    apiRequest<{ balanced: string; reactionType: string; verified: boolean }>(
      '/labs/chemistry/balance',
      {
        method: 'POST',
        body: { equation },
      }
    ),

  solveCircuit: (
    components: CircuitComponent[],
    wires: CircuitWire[]
  ): Promise<CircuitSimulationResult> =>
    apiRequest<CircuitSimulationResult>('/labs/electronics/solve', {
      method: 'POST',
      body: { components, wires },
    }),

  simulateRobotics: (config: RoboticsConfig): Promise<RoboticsSimulationResult> =>
    apiRequest<RoboticsSimulationResult>('/labs/robotics/simulate', {
      method: 'POST',
      body: config,
    }),

  runCode: (language: SupportedLanguage, code: string): Promise<CodeExecutionResult> =>
    apiRequest<CodeExecutionResult>('/labs/coding/run', {
      method: 'POST',
      body: { language, code },
    }),

  saveProject: (payload: {
    id?: string;
    labType: LabType;
    title: string;
    subject: string;
    difficultyLevel?: DifficultyLevel;
    experimentId?: string;
    stateJson: Record<string, unknown>;
    resultsJson?: Record<string, unknown>;
    reportText?: string;
  }): Promise<{ project: LabProject }> =>
    apiRequest<{ project: LabProject }>('/labs/projects', {
      method: 'POST',
      body: payload,
    }),

  duplicateProject: (id: string): Promise<{ project: LabProject }> =>
    apiRequest<{ project: LabProject }>(`/labs/projects/${id}/duplicate`, {
      method: 'POST',
    }),

  deleteProject: (id: string): Promise<{ message: string }> =>
    apiRequest<{ message: string }>(`/labs/projects/${id}`, {
      method: 'DELETE',
    }),

  askAiAssistant: (payload: {
    labType: LabType;
    experimentName: string;
    workspaceSummary: string;
    question: string;
  }): Promise<{ answer: string }> =>
    apiRequest<{ answer: string }>('/labs/ai-assistant', {
      method: 'POST',
      body: payload,
    }),
};
