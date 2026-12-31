import {
  MASTER_LAB_ASSETS,
  type AssetCategory,
  type LabSubject,
  type MasterLabAsset,
} from './masterAssetInventory';

export interface RegisteredLabAsset extends MasterLabAsset {
  simulationImplemented: boolean;
  loadError?: string;
}

const EXPANSION_PART2_ASSETS: RegisteredLabAsset[] = [
  // Physics (2 advanced additions)
  {
    id: 'phy-incline-ramp',
    subject: 'physics',
    category: 'equipment',
    name: 'Inclined Plane Track',
    description: 'Adjustable friction ramp for gravity decomposition and acceleration trials.',
    visualKey: 'pendulum',
    modelFileRef: 'components/labs/PhysicsEnginePanel.tsx',
    thumbnailRef: 'components/labs/EquipmentSvg.tsx#pendulum',
    renderFormat: 'procedural-svg',
    glb3dStatus: 'planned_3d_glb',
    license: 'Original Vector — OBITO AI',
    defaultProperties: { angleDeg: 30, mu: 0.2, unit: 'deg' },
    supportedInteractions: ['inspect', 'place', 'drag', 'edit', 'remove'],
    compatibleExperiments: ['Inclined plane acceleration a = g(sinθ − μcosθ)'],
    color: '#FF174F',
    simulationImplemented: true,
  },
  {
    id: 'phy-wave-generator',
    subject: 'physics',
    category: 'instrument',
    name: 'Harmonic Wave Generator',
    description: 'Frequency and wavelength oscillator illustrating transverse sine waves.',
    visualKey: 'spring',
    modelFileRef: 'components/labs/PhysicsEnginePanel.tsx',
    thumbnailRef: 'components/labs/EquipmentSvg.tsx#spring',
    renderFormat: 'procedural-svg',
    glb3dStatus: 'planned_3d_glb',
    license: 'Original Vector — OBITO AI',
    defaultProperties: { freqHz: 4, lambdaM: 2.5, unit: 'Hz' },
    supportedInteractions: ['inspect', 'edit'],
    compatibleExperiments: ['Wave speed v = fλ'],
    color: '#A45CFF',
    simulationImplemented: true,
  },
  // Chemistry (2 advanced additions)
  {
    id: 'chem-ph-meter',
    subject: 'chemistry',
    category: 'instrument',
    name: 'Digital pH Meter',
    description: 'Benchtop probe displaying logarithmic [H⁺] pH and pOH classifications.',
    visualKey: 'cylinder',
    modelFileRef: 'components/labs/ChemistryEnginePanel.tsx',
    thumbnailRef: 'components/labs/EquipmentSvg.tsx#cylinder',
    renderFormat: 'procedural-svg',
    glb3dStatus: 'planned_3d_glb',
    license: 'Original Vector — OBITO AI',
    defaultProperties: { rangeMin: 0, rangeMax: 14, tempC: 25, unit: 'pH' },
    supportedInteractions: ['inspect', 'edit'],
    compatibleExperiments: ['pH scale exploration', 'pH + pOH = 14'],
    color: '#38BDF8',
    simulationImplemented: true,
  },
  {
    id: 'chem-analytical-balance',
    subject: 'chemistry',
    category: 'instrument',
    name: 'Analytical Balance',
    description: 'Conceptual mass balance verifying reactant vs. product atom conservation.',
    visualKey: 'beaker',
    modelFileRef: 'components/labs/ChemistryEnginePanel.tsx',
    thumbnailRef: 'components/labs/EquipmentSvg.tsx#beaker',
    renderFormat: 'procedural-svg',
    glb3dStatus: 'planned_3d_glb',
    license: 'Original Vector — OBITO AI',
    defaultProperties: { precisionG: 0.1, unit: 'g' },
    supportedInteractions: ['inspect', 'edit'],
    compatibleExperiments: ['Conservation of mass', 'Solubility solute mass'],
    color: '#FBBF24',
    simulationImplemented: true,
  },
  // Biology (2 advanced additions)
  {
    id: 'bio-punnett-board',
    subject: 'biology',
    category: 'model',
    name: 'Mendelian Inheritance Board',
    description: '2×2 monohybrid Punnett matrix computing genotype and phenotype ratios.',
    visualKey: 'dna',
    modelFileRef: 'components/labs/BiologyEnginePanel.tsx',
    thumbnailRef: 'components/labs/EquipmentSvg.tsx#dna',
    renderFormat: 'procedural-svg',
    glb3dStatus: 'planned_3d_glb',
    license: 'Original Vector — OBITO AI',
    defaultProperties: { parent1: 'Aa', parent2: 'Aa' },
    supportedInteractions: ['inspect', 'edit'],
    compatibleExperiments: ['Monohybrid cross', 'Dominant/recessive ratios'],
    color: '#A45CFF',
    simulationImplemented: true,
  },
  {
    id: 'bio-ecology-pyramid',
    subject: 'biology',
    category: 'model',
    name: 'Trophic Energy Pyramid',
    description: '4-level ecological model applying Lindeman 10% energy transfer law.',
    visualKey: 'slide',
    modelFileRef: 'components/labs/BiologyEnginePanel.tsx',
    thumbnailRef: 'components/labs/EquipmentSvg.tsx#slide',
    renderFormat: 'procedural-svg',
    glb3dStatus: 'planned_3d_glb',
    license: 'Original Vector — OBITO AI',
    defaultProperties: { producerKcal: 10000, unit: 'kcal' },
    supportedInteractions: ['inspect', 'edit'],
    compatibleExperiments: ['Trophic energy transfer (10% law)'],
    color: '#10B981',
    simulationImplemented: true,
  },
  // Electronics (2 advanced additions)
  {
    id: 'elec-oscilloscope',
    subject: 'electronics',
    category: 'instrument',
    name: 'Educational Oscilloscope',
    description: 'Single-channel voltage-vs-time waveform plotter for RC step response.',
    visualKey: 'capacitor',
    modelFileRef: 'components/labs/ElectronicsEnginePanel.tsx',
    thumbnailRef: 'components/labs/EquipmentSvg.tsx#capacitor',
    renderFormat: 'procedural-svg',
    glb3dStatus: 'planned_3d_glb',
    license: 'Original Vector — OBITO AI',
    defaultProperties: { windowTau: 5, points: 21 },
    supportedInteractions: ['inspect', 'edit'],
    compatibleExperiments: ['RC charge curve Vc(t)'],
    color: '#FBBF24',
    simulationImplemented: true,
  },
  {
    id: 'elec-multimeter',
    subject: 'electronics',
    category: 'instrument',
    name: 'Digital Multimeter',
    description: 'Voltmeter/Ammeter/Ohmmeter readout driven strictly by circuitEngine.',
    visualKey: 'resistor',
    modelFileRef: 'components/labs/ElectronicsEnginePanel.tsx',
    thumbnailRef: 'components/labs/EquipmentSvg.tsx#resistor',
    renderFormat: 'procedural-svg',
    glb3dStatus: 'planned_3d_glb',
    license: 'Original Vector — OBITO AI',
    defaultProperties: { modes: 'V, mA, Ω' },
    supportedInteractions: ['inspect', 'edit'],
    compatibleExperiments: ['Series', 'Parallel', 'Voltage divider', 'LED limiter'],
    color: '#38BDF8',
    simulationImplemented: true,
  },
  // Robotics (2 advanced additions)
  {
    id: 'robo-2dof-arm',
    subject: 'robotics',
    category: 'model',
    name: '2-DOF Articulated Arm',
    description: 'Planar two-link servo manipulator with live end-effector kinematics.',
    visualKey: 'chassis',
    modelFileRef: 'components/labs/RoboticsEnginePanel.tsx',
    thumbnailRef: 'components/labs/EquipmentSvg.tsx#chassis',
    renderFormat: 'procedural-svg',
    glb3dStatus: 'planned_3d_glb',
    license: 'Original Vector — OBITO AI',
    defaultProperties: { l1Cm: 12, l2Cm: 10, unit: 'cm' },
    supportedInteractions: ['inspect', 'edit'],
    compatibleExperiments: ['2-DOF forward kinematics'],
    color: '#F97316',
    simulationImplemented: true,
  },
  {
    id: 'robo-block-engine',
    subject: 'robotics',
    category: 'editor',
    name: 'Visual Block Sequencer',
    description: 'Grid-based block executor supporting loops and obstacle avoidance.',
    visualKey: 'sensor',
    modelFileRef: 'components/labs/RoboticsEnginePanel.tsx',
    thumbnailRef: 'components/labs/EquipmentSvg.tsx#sensor',
    renderFormat: 'procedural-svg',
    glb3dStatus: 'planned_3d_glb',
    license: 'Original Vector — OBITO AI',
    defaultProperties: { gridSize: 5, maxLoop: 2 },
    supportedInteractions: ['inspect', 'edit'],
    compatibleExperiments: ['Block code loops', 'Obstacle avoidance'],
    color: '#A45CFF',
    simulationImplemented: true,
  },
  // Coding (2 advanced additions)
  {
    id: 'code-file-manager',
    subject: 'coding',
    category: 'editor',
    name: 'Multi-File Explorer',
    description: 'Validated project file manager blocking path traversal and illegal names.',
    visualKey: 'battery',
    modelFileRef: 'components/labs/CodingLabView.tsx',
    thumbnailRef: 'components/labs/EquipmentSvg.tsx#battery',
    renderFormat: 'procedural-svg',
    glb3dStatus: 'planned_3d_glb',
    license: 'Original — OBITO AI',
    defaultProperties: { maxNameLength: 48 },
    supportedInteractions: ['inspect', 'edit', 'remove'],
    compatibleExperiments: ['Multi-file web projects', 'Python scripts'],
    color: '#10B981',
    simulationImplemented: true,
  },
  {
    id: 'code-formatter',
    subject: 'coding',
    category: 'instrument',
    name: 'Code Formatter Utility',
    description: 'Tab-to-2-spaces normalizer and trailing-whitespace trimmer.',
    visualKey: 'led',
    modelFileRef: 'services/coding/codingLabUtils.ts',
    thumbnailRef: 'components/labs/EquipmentSvg.tsx#led',
    renderFormat: 'procedural-svg',
    glb3dStatus: 'planned_3d_glb',
    license: 'Original — OBITO AI',
    defaultProperties: { indentSpaces: 2 },
    supportedInteractions: ['inspect', 'edit'],
    compatibleExperiments: ['Code formatting'],
    color: '#38BDF8',
    simulationImplemented: true,
  },
];

export const CENTRAL_ASSET_REGISTRY: RegisteredLabAsset[] = [
  ...MASTER_LAB_ASSETS.map((a): RegisteredLabAsset => ({
    ...a,
    simulationImplemented: true,
  })),
  ...EXPANSION_PART2_ASSETS,
];

export function filterRegistry(
  query: string,
  subject: LabSubject | 'all' = 'all',
  category: AssetCategory | 'all' = 'all'
): RegisteredLabAsset[] {
  const q = query.trim().toLowerCase();
  return CENTRAL_ASSET_REGISTRY.filter((asset) => {
    if (subject !== 'all' && asset.subject !== subject) return false;
    if (category !== 'all' && asset.category !== category) return false;
    if (!q) return true;
    return (
      asset.name.toLowerCase().includes(q) ||
      asset.description.toLowerCase().includes(q) ||
      asset.id.toLowerCase().includes(q) ||
      asset.compatibleExperiments.some((e) => e.toLowerCase().includes(q))
    );
  });
}

export function getRegistryStats() {
  const bySubject: Record<LabSubject, number> = {
    physics: 0,
    chemistry: 0,
    biology: 0,
    electronics: 0,
    robotics: 0,
    coding: 0,
  };
  for (const a of CENTRAL_ASSET_REGISTRY) {
    bySubject[a.subject] += 1;
  }
  return {
    totalAssets: CENTRAL_ASSET_REGISTRY.length,
    expansionCount: EXPANSION_PART2_ASSETS.length,
    simReadyCount: CENTRAL_ASSET_REGISTRY.filter((a) => a.simulationImplemented).length,
    bundledGlbCount: 0,
    bySubject,
  };
}
