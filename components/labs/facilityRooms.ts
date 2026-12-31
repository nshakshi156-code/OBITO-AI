import type { LabSubject } from './masterAssetInventory';

export interface FacilityHotspot {
  id: string;
  label: string;
  assetId: string;
  x: number;
  y: number;
  description: string;
}

export interface FacilityRoomSpec {
  id: LabSubject;
  signage: string;
  subtitle: string;
  accentColor: string;
  wallTint: string;
  floorTint: string;
  lightingLabel: string;
  hotspots: FacilityHotspot[];
}

export const FACILITY_ROOMS: Record<LabSubject, FacilityRoomSpec> = {
  physics: {
    id: 'physics',
    signage: 'PHYSICS RESEARCH BAY 01',
    subtitle: 'Mechanics • Optics Bench • Wave Tank',
    accentColor: '#FF174F',
    wallTint: '#16111F',
    floorTint: '#0D0A14',
    lightingLabel: 'Overhead Neutral + Crimson Accent',
    hotspots: [
      { id: 'phy-hs-1', label: 'Pendulum Rig', assetId: 'phy-pendulum', x: 76, y: 92, description: 'Simple pendulum stand for harmonic period T = 2π√(L/g).' },
      { id: 'phy-hs-2', label: 'Optics Bench', assetId: 'phy-lens', x: 150, y: 98, description: 'Biconvex lens & concave mirror rail for ray optics.' },
      { id: 'phy-hs-3', label: 'Wave Monitor', assetId: 'phy-wave-generator', x: 224, y: 78, description: 'Live transverse wave speed v = fλ oscilloscope display.' },
    ],
  },
  chemistry: {
    id: 'chemistry',
    signage: 'CHEMISTRY RESEARCH BAY 02',
    subtitle: 'Glassware • pH Station • Balance',
    accentColor: '#10B981',
    wallTint: '#0E1718',
    floorTint: '#091012',
    lightingLabel: 'Clean Daylight + Emerald Accent',
    hotspots: [
      { id: 'chem-hs-1', label: 'Glassware Bench', assetId: 'chem-beaker', x: 74, y: 96, description: 'Borosilicate beakers, flasks & measuring cylinders.' },
      { id: 'chem-hs-2', label: 'Digital pH Meter', assetId: 'chem-ph-meter', x: 150, y: 92, description: 'Logarithmic [H⁺] probe displaying pH/pOH (0–14).' },
      { id: 'chem-hs-3', label: 'Mass Balance', assetId: 'chem-analytical-balance', x: 224, y: 94, description: 'Atom-conservation verification station (no hazardous prep).' },
    ],
  },
  biology: {
    id: 'biology',
    signage: 'BIOSCIENCE RESEARCH BAY 03',
    subtitle: 'Microscopy • Genetics • Ecology',
    accentColor: '#38BDF8',
    wallTint: '#0C141E',
    floorTint: '#080D14',
    lightingLabel: 'Cool Lab LED + Cyan Accent',
    hotspots: [
      { id: 'bio-hs-1', label: 'Microscope Desk', assetId: 'bio-microscope', x: 78, y: 92, description: 'Compound optical microscope (40×–1000×) with FOV scale bar.' },
      { id: 'bio-hs-2', label: 'DNA Display', assetId: 'bio-dna', x: 152, y: 78, description: 'Interactive base-pairing & Mendelian Punnett genetics board.' },
      { id: 'bio-hs-3', label: 'Ecology Screen', assetId: 'bio-ecology-pyramid', x: 224, y: 86, description: 'Lindeman 10% trophic energy pyramid visualizer.' },
    ],
  },
  electronics: {
    id: 'electronics',
    signage: 'ELECTRONICS BAY 04',
    subtitle: 'Oscilloscope • Multimeter • Breadboard',
    accentColor: '#FBBF24',
    wallTint: '#181412',
    floorTint: '#0F0D0B',
    lightingLabel: 'ESD Bench LED + Amber Accent',
    hotspots: [
      { id: 'elec-hs-1', label: 'DC Power & LED', assetId: 'elec-battery', x: 74, y: 96, description: 'Regulated DC source with current-limited LED test rail.' },
      { id: 'elec-hs-2', label: 'Multimeter', assetId: 'elec-multimeter', x: 150, y: 90, description: 'Live Voltmeter/Ammeter/Ohmmeter driven by circuitEngine.' },
      { id: 'elec-hs-3', label: 'Oscilloscope', assetId: 'elec-oscilloscope', x: 226, y: 80, description: 'RC step-charge waveform scope plotted over 5τ.' },
    ],
  },
  robotics: {
    id: 'robotics',
    signage: 'ROBOTICS FACILITY BAY 05',
    subtitle: 'Assembly • 2-DOF Arm • Block Arena',
    accentColor: '#F97316',
    wallTint: '#1A1210',
    floorTint: '#110C0B',
    lightingLabel: 'Industrial High-Bay + Orange Accent',
    hotspots: [
      { id: 'robo-hs-1', label: 'Drive Chassis', assetId: 'robo-chassis', x: 78, y: 98, description: 'Differential drive rover with ultrasonic echo rangefinder.' },
      { id: 'robo-hs-2', label: '2-DOF Arm Rig', assetId: 'robo-2dof-arm', x: 152, y: 86, description: 'Planar articulated servo arm with live TCP coordinates.' },
      { id: 'robo-hs-3', label: 'Control Arena', assetId: 'robo-block-engine', x: 226, y: 92, description: '5×5 autonomous grid executing visual loop/condition blocks.' },
    ],
  },
  coding: {
    id: 'coding',
    signage: 'SOFTWARE LAB BAY 06',
    subtitle: 'Multi-Monitor IDE • Sandboxed Preview',
    accentColor: '#A45CFF',
    wallTint: '#141020',
    floorTint: '#0B0913',
    lightingLabel: 'Studio Bias LED + Violet Accent',
    hotspots: [
      { id: 'code-hs-1', label: 'Code Terminal', assetId: 'code-editor-pane', x: 80, y: 84, description: 'Dark monospace editor with line gutter & formatter.' },
      { id: 'code-hs-2', label: 'File Explorer', assetId: 'code-file-manager', x: 150, y: 94, description: 'Validated multi-file workspace blocking path traversal.' },
      { id: 'code-hs-3', label: 'Sandbox Display', assetId: 'code-sandbox-preview', x: 222, y: 80, description: 'Isolated iframe preview using sandbox="allow-scripts".' },
    ],
  },
};

export const FACILITY_ROOM_LIST: FacilityRoomSpec[] = Object.values(FACILITY_ROOMS);
