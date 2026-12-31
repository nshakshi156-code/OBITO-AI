import type { EquipmentVisualKey } from './equipmentCatalog';

export type LabSubject =
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'electronics'
  | 'robotics'
  | 'coding';

export type AssetCategory =
  | 'equipment'
  | 'material'
  | 'component'
  | 'model'
  | 'instrument'
  | 'editor';

export type AssetLoadingStatus = 'ready' | 'planned_3d_glb';

export interface MasterLabAsset {
  id: string;
  subject: LabSubject;
  category: AssetCategory;
  name: string;
  description: string;
  visualKey: EquipmentVisualKey;
  modelFileRef: string;
  thumbnailRef: string;
  renderFormat: 'procedural-svg';
  glb3dStatus: AssetLoadingStatus;
  license: string;
  defaultProperties: Record<string, string | number>;
  supportedInteractions: ('inspect' | 'place' | 'drag' | 'edit' | 'remove')[];
  compatibleExperiments: string[];
  color: string;
}

export const MASTER_LAB_ASSETS: MasterLabAsset[] = [
  // Physics
  {
    id: 'phy-pendulum', subject: 'physics', category: 'equipment', name: 'Simple Pendulum',
    description: 'Calibrated brass bob on a lightweight cord for harmonic motion.',
    visualKey: 'pendulum', modelFileRef: 'components/labs/EquipmentSvg.tsx#pendulum', thumbnailRef: 'components/labs/EquipmentSvg.tsx#pendulum',
    renderFormat: 'procedural-svg', glb3dStatus: 'planned_3d_glb', license: 'Original Vector — OBITO AI',
    defaultProperties: { lengthM: 2.0, min: 0.5, max: 5.0, unit: 'm' },
    supportedInteractions: ['inspect', 'place', 'drag', 'edit', 'remove'],
    compatibleExperiments: ['Period T = 2π√(L/g)', 'Gravitational acceleration'], color: '#FF174F',
  },
  {
    id: 'phy-spring', subject: 'physics', category: 'equipment', name: 'Helical Spring',
    description: 'Ideal Hooke spring for oscillation and force-extension models.',
    visualKey: 'spring', modelFileRef: 'components/labs/EquipmentSvg.tsx#spring', thumbnailRef: 'components/labs/EquipmentSvg.tsx#spring',
    renderFormat: 'procedural-svg', glb3dStatus: 'planned_3d_glb', license: 'Original Vector — OBITO AI',
    defaultProperties: { kNm: 20, min: 5, max: 100, unit: 'N/m' },
    supportedInteractions: ['inspect', 'place', 'drag', 'edit', 'remove'],
    compatibleExperiments: ['Spring SHM T = 2π√(m/k)', 'Hooke Law F = -kx'], color: '#A45CFF',
  },
  {
    id: 'phy-lens', subject: 'physics', category: 'component', name: 'Biconvex Lens',
    description: 'Converging thin optical lens for ray-tracing demonstrations.',
    visualKey: 'lens', modelFileRef: 'components/labs/EquipmentSvg.tsx#lens', thumbnailRef: 'components/labs/EquipmentSvg.tsx#lens',
    renderFormat: 'procedural-svg', glb3dStatus: 'planned_3d_glb', license: 'Original Vector — OBITO AI',
    defaultProperties: { focalCm: 15, min: 5, max: 50, unit: 'cm' },
    supportedInteractions: ['inspect', 'place', 'drag', 'edit', 'remove'],
    compatibleExperiments: ['Thin lens equation', 'Focal length'], color: '#38BDF8',
  },
  {
    id: 'phy-mirror', subject: 'physics', category: 'component', name: 'Concave Mirror',
    description: 'Spherical reflecting mirror for optics reflection studies.',
    visualKey: 'mirror', modelFileRef: 'components/labs/EquipmentSvg.tsx#mirror', thumbnailRef: 'components/labs/EquipmentSvg.tsx#mirror',
    renderFormat: 'procedural-svg', glb3dStatus: 'planned_3d_glb', license: 'Original Vector — OBITO AI',
    defaultProperties: { radiusCm: 30, min: 10, max: 80, unit: 'cm' },
    supportedInteractions: ['inspect', 'place', 'drag', 'edit', 'remove'],
    compatibleExperiments: ['Reflection law', 'Focal convergence'], color: '#FBBF24',
  },
  // Chemistry
  {
    id: 'chem-beaker', subject: 'chemistry', category: 'equipment', name: 'Borosilicate Beaker',
    description: 'Graduated 250 mL vessel for conceptual aqueous solutions.',
    visualKey: 'beaker', modelFileRef: 'components/labs/EquipmentSvg.tsx#beaker', thumbnailRef: 'components/labs/EquipmentSvg.tsx#beaker',
    renderFormat: 'procedural-svg', glb3dStatus: 'planned_3d_glb', license: 'Original Vector — OBITO AI',
    defaultProperties: { volumeMl: 150, min: 25, max: 250, unit: 'mL' },
    supportedInteractions: ['inspect', 'place', 'drag', 'edit', 'remove'],
    compatibleExperiments: ['Solubility saturation', 'Dilution C₁V₁ = C₂V₂'], color: '#38BDF8',
  },
  {
    id: 'chem-flask', subject: 'chemistry', category: 'equipment', name: 'Erlenmeyer Flask',
    description: 'Conical flask for molarity and mixing concept models.',
    visualKey: 'flask', modelFileRef: 'components/labs/EquipmentSvg.tsx#flask', thumbnailRef: 'components/labs/EquipmentSvg.tsx#flask',
    renderFormat: 'procedural-svg', glb3dStatus: 'planned_3d_glb', license: 'Original Vector — OBITO AI',
    defaultProperties: { molarityM: 1.0, min: 0.5, max: 5.0, unit: 'M' },
    supportedInteractions: ['inspect', 'place', 'drag', 'edit', 'remove'],
    compatibleExperiments: ['Molarity M = n/V'], color: '#10B981',
  },
  {
    id: 'chem-tube', subject: 'chemistry', category: 'equipment', name: 'Test Tube',
    description: 'Small sample tube for pH indicator comparisons.',
    visualKey: 'test_tube', modelFileRef: 'components/labs/EquipmentSvg.tsx#test_tube', thumbnailRef: 'components/labs/EquipmentSvg.tsx#test_tube',
    renderFormat: 'procedural-svg', glb3dStatus: 'planned_3d_glb', license: 'Original Vector — OBITO AI',
    defaultProperties: { simPh: 7.0, min: 1.0, max: 14.0, unit: 'pH' },
    supportedInteractions: ['inspect', 'place', 'drag', 'edit', 'remove'],
    compatibleExperiments: ['pH scale exploration'], color: '#A45CFF',
  },
  {
    id: 'chem-cylinder', subject: 'chemistry', category: 'instrument', name: 'Measuring Cylinder',
    description: 'Precision graduated cylinder for volume readings.',
    visualKey: 'cylinder', modelFileRef: 'components/labs/EquipmentSvg.tsx#cylinder', thumbnailRef: 'components/labs/EquipmentSvg.tsx#cylinder',
    renderFormat: 'procedural-svg', glb3dStatus: 'planned_3d_glb', license: 'Original Vector — OBITO AI',
    defaultProperties: { volumeMl: 50, min: 10, max: 100, unit: 'mL' },
    supportedInteractions: ['inspect', 'place', 'drag', 'edit', 'remove'],
    compatibleExperiments: ['Precision volume'], color: '#FBBF24',
  },
  // Biology
  {
    id: 'bio-microscope', subject: 'biology', category: 'instrument', name: 'Compound Microscope',
    description: 'Optical microscope with 40×–1000× magnification presets and FOV scale bar.',
    visualKey: 'microscope', modelFileRef: 'components/labs/EquipmentSvg.tsx#microscope', thumbnailRef: 'components/labs/EquipmentSvg.tsx#microscope',
    renderFormat: 'procedural-svg', glb3dStatus: 'planned_3d_glb', license: 'Original Vector — OBITO AI',
    defaultProperties: { mag: 400, min: 40, max: 1000, unit: '×' },
    supportedInteractions: ['inspect', 'place', 'drag', 'edit', 'remove'],
    compatibleExperiments: ['Cellular microscopy', 'Optical FOV'], color: '#38BDF8',
  },
  {
    id: 'bio-slide', subject: 'biology', category: 'material', name: 'Prepared Cell Slide',
    description: 'Glass slide mounting onion epidermis, cheek epithelium, blood, or paramecium.',
    visualKey: 'slide', modelFileRef: 'components/labs/EquipmentSvg.tsx#slide', thumbnailRef: 'components/labs/EquipmentSvg.tsx#slide',
    renderFormat: 'procedural-svg', glb3dStatus: 'planned_3d_glb', license: 'Original Vector — OBITO AI',
    defaultProperties: { focusPct: 80, min: 10, max: 100, unit: '%' },
    supportedInteractions: ['inspect', 'place', 'drag', 'edit', 'remove'],
    compatibleExperiments: ['Plant & animal cell observation'], color: '#10B981',
  },
  {
    id: 'bio-dna', subject: 'biology', category: 'model', name: 'DNA Helix Model',
    description: 'Double-helix structural reference showing A–T and G–C base pairs.',
    visualKey: 'dna', modelFileRef: 'components/labs/EquipmentSvg.tsx#dna', thumbnailRef: 'components/labs/EquipmentSvg.tsx#dna',
    renderFormat: 'procedural-svg', glb3dStatus: 'planned_3d_glb', license: 'Original Vector — OBITO AI',
    defaultProperties: { turns: 4, min: 1, max: 10, unit: 'turns' },
    supportedInteractions: ['inspect', 'place', 'drag', 'edit', 'remove'],
    compatibleExperiments: ['DNA base-pairing', 'GC content'], color: '#A45CFF',
  },
  // Electronics
  {
    id: 'elec-battery', subject: 'electronics', category: 'component', name: 'DC Battery Pack',
    description: 'Regulated DC voltage source for Ohm Law circuits.',
    visualKey: 'battery', modelFileRef: 'components/labs/EquipmentSvg.tsx#battery', thumbnailRef: 'components/labs/EquipmentSvg.tsx#battery',
    renderFormat: 'procedural-svg', glb3dStatus: 'planned_3d_glb', license: 'Original Vector — OBITO AI',
    defaultProperties: { voltageV: 9, min: 1, max: 24, unit: 'V' },
    supportedInteractions: ['inspect', 'place', 'drag', 'edit', 'remove'],
    compatibleExperiments: ['Series & parallel circuits', 'Voltage divider'], color: '#FF174F',
  },
  {
    id: 'elec-resistor', subject: 'electronics', category: 'component', name: 'Axial Resistor',
    description: 'Precision carbon-film resistor limiting branch current.',
    visualKey: 'resistor', modelFileRef: 'components/labs/EquipmentSvg.tsx#resistor', thumbnailRef: 'components/labs/EquipmentSvg.tsx#resistor',
    renderFormat: 'procedural-svg', glb3dStatus: 'planned_3d_glb', license: 'Original Vector — OBITO AI',
    defaultProperties: { resistanceOhm: 330, min: 100, max: 2000, unit: 'Ω' },
    supportedInteractions: ['inspect', 'place', 'drag', 'edit', 'remove'],
    compatibleExperiments: ['Current limiting', 'RC τ = R·C'], color: '#FBBF24',
  },
  {
    id: 'elec-capacitor', subject: 'electronics', category: 'component', name: 'Electrolytic Capacitor',
    description: 'Energy storage component defining RC time constant τ.',
    visualKey: 'capacitor', modelFileRef: 'components/labs/EquipmentSvg.tsx#capacitor', thumbnailRef: 'components/labs/EquipmentSvg.tsx#capacitor',
    renderFormat: 'procedural-svg', glb3dStatus: 'planned_3d_glb', license: 'Original Vector — OBITO AI',
    defaultProperties: { capUf: 100, min: 50, max: 500, unit: 'µF' },
    supportedInteractions: ['inspect', 'place', 'drag', 'edit', 'remove'],
    compatibleExperiments: ['RC charging oscilloscope'], color: '#38BDF8',
  },
  {
    id: 'elec-led', subject: 'electronics', category: 'component', name: 'Indicator LED',
    description: 'Light-emitting diode (typical forward drop Vf ≈ 2.0V).',
    visualKey: 'led', modelFileRef: 'components/labs/EquipmentSvg.tsx#led', thumbnailRef: 'components/labs/EquipmentSvg.tsx#led',
    renderFormat: 'procedural-svg', glb3dStatus: 'planned_3d_glb', license: 'Original Vector — OBITO AI',
    defaultProperties: { vf: 2.0, min: 1.6, max: 3.4, unit: 'V' },
    supportedInteractions: ['inspect', 'place', 'drag', 'edit', 'remove'],
    compatibleExperiments: ['Safe LED drive'], color: '#10B981',
  },
  // Robotics
  {
    id: 'robo-chassis', subject: 'robotics', category: 'model', name: 'Rover Chassis',
    description: 'Aluminum base frame supporting wheels, sensors, and controller.',
    visualKey: 'chassis', modelFileRef: 'components/labs/EquipmentSvg.tsx#chassis', thumbnailRef: 'components/labs/EquipmentSvg.tsx#chassis',
    renderFormat: 'procedural-svg', glb3dStatus: 'planned_3d_glb', license: 'Original Vector — OBITO AI',
    defaultProperties: { massG: 350, min: 200, max: 800, unit: 'g' },
    supportedInteractions: ['inspect', 'place', 'drag', 'edit', 'remove'],
    compatibleExperiments: ['Mass budgeting', 'Differential drive'], color: '#F97316',
  },
  {
    id: 'robo-motor', subject: 'robotics', category: 'component', name: 'DC Gearmotor',
    description: 'High-torque motor wheel assembly for differential drive.',
    visualKey: 'motor', modelFileRef: 'components/labs/EquipmentSvg.tsx#motor', thumbnailRef: 'components/labs/EquipmentSvg.tsx#motor',
    renderFormat: 'procedural-svg', glb3dStatus: 'planned_3d_glb', license: 'Original Vector — OBITO AI',
    defaultProperties: { rpm: 120, min: 40, max: 300, unit: 'RPM' },
    supportedInteractions: ['inspect', 'place', 'drag', 'edit', 'remove'],
    compatibleExperiments: ['Wheel velocity & turning'], color: '#A45CFF',
  },
  {
    id: 'robo-sensor', subject: 'robotics', category: 'component', name: 'Ultrasonic Sensor',
    description: 'HC-SR04 style distance module measuring echo time.',
    visualKey: 'sensor', modelFileRef: 'components/labs/EquipmentSvg.tsx#sensor', thumbnailRef: 'components/labs/EquipmentSvg.tsx#sensor',
    renderFormat: 'procedural-svg', glb3dStatus: 'planned_3d_glb', license: 'Original Vector — OBITO AI',
    defaultProperties: { rangeCm: 40, min: 10, max: 200, unit: 'cm' },
    supportedInteractions: ['inspect', 'place', 'drag', 'edit', 'remove'],
    compatibleExperiments: ['Obstacle avoidance', 'Echo timing'], color: '#38BDF8',
  },
  // Coding
  {
    id: 'code-editor-pane', subject: 'coding', category: 'editor', name: 'Monospace Code Editor',
    description: 'Cross-platform dark code editor with synchronized line-number gutter and formatter.',
    visualKey: 'sensor', modelFileRef: 'components/labs/CodingLabView.tsx', thumbnailRef: 'components/labs/EquipmentSvg.tsx#sensor',
    renderFormat: 'procedural-svg', glb3dStatus: 'planned_3d_glb', license: 'Original — OBITO AI',
    defaultProperties: { fontSizePx: 12, tabSpaces: 2, lineNumbers: 'enabled' },
    supportedInteractions: ['inspect', 'edit'],
    compatibleExperiments: ['Python Scripts', 'JavaScript Logic', 'HTML/CSS Layouts'], color: '#A45CFF',
  },
  {
    id: 'code-sandbox-preview', subject: 'coding', category: 'instrument', name: 'Sandboxed Live Preview',
    description: 'Isolated iframe preview using sandbox="allow-scripts" for safe web rendering.',
    visualKey: 'lens', modelFileRef: 'services/coding/codingLabUtils.ts', thumbnailRef: 'components/labs/EquipmentSvg.tsx#lens',
    renderFormat: 'procedural-svg', glb3dStatus: 'planned_3d_glb', license: 'Original — OBITO AI',
    defaultProperties: { sandbox: 'allow-scripts', platform: 'web' },
    supportedInteractions: ['inspect', 'edit'],
    compatibleExperiments: ['HTML Preview', 'CSS Styling Cards'], color: '#38BDF8',
  },
];

export function filterMasterAssets(
  query: string,
  subject: LabSubject | 'all' = 'all'
): MasterLabAsset[] {
  const q = query.trim().toLowerCase();
  return MASTER_LAB_ASSETS.filter((asset) => {
    const subjectMatch = subject === 'all' || asset.subject === subject;
    if (!subjectMatch) return false;
    if (!q) return true;
    return (
      asset.name.toLowerCase().includes(q) ||
      asset.description.toLowerCase().includes(q) ||
      asset.id.toLowerCase().includes(q) ||
      asset.category.toLowerCase().includes(q)
    );
  });
}

export function getMasterInventoryStats() {
  const bySubject: Record<LabSubject, number> = {
    physics: 0,
    chemistry: 0,
    biology: 0,
    electronics: 0,
    robotics: 0,
    coding: 0,
  };
  for (const a of MASTER_LAB_ASSETS) {
    bySubject[a.subject] += 1;
  }
  return {
    totalAssets: MASTER_LAB_ASSETS.length,
    readySvgCount: MASTER_LAB_ASSETS.filter((a) => a.renderFormat === 'procedural-svg').length,
    bundledGlbCount: 0,
    bySubject,
  };
}
