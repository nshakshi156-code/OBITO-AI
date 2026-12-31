export type InventorySubject =
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'electronics'
  | 'robotics'
  | 'coding';

export type InventoryDifficulty = 'beginner' | 'intermediate' | 'advanced';
export type SimulationSupport = 'simulated' | 'interactive_model' | 'reference';
export type SafetyLevel = 'safe' | 'standard_lab' | 'supervised';

export interface SubjectInventoryItem {
  id: string;
  name: string;
  subject: InventorySubject;
  category: string;
  subcategory: string;
  description: string;
  educationalPurpose: string;
  scientificConcept: string;
  difficulty: InventoryDifficulty;
  equipmentType: string;
  icon: string;
  asset3dRef: string | null; // Honest: null until actual GLB/GLTF model is bundled
  available: boolean;
  totalQty: number;
  availableQty: number;
  unit: string;
  simulationSupport: SimulationSupport;
  interactionType: 'configure' | 'measure' | 'assemble' | 'inspect' | 'code';
  compatibleExperiments: string[];
  safetyLevel: SafetyLevel;
  instructions: string;
}

type RawSeed = readonly [
  name: string,
  subcategory: string,
  concept: string,
  difficulty: InventoryDifficulty,
  sim: SimulationSupport,
  interaction: SubjectInventoryItem['interactionType'],
  experiments: string[],
  qty: number,
  unit: string,
  safety?: SafetyLevel
];

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildGroup(
  subject: InventorySubject,
  category: string,
  icon: string,
  equipmentType: string,
  rows: readonly RawSeed[]
): SubjectInventoryItem[] {
  return rows.map((row, idx) => {
    const [name, subcategory, concept, difficulty, sim, interaction, experiments, qty, unit, safety = 'safe'] = row;
    return {
      id: `${subject}-${slugify(category)}-${slugify(name)}-${idx + 1}`,
      name,
      subject,
      category,
      subcategory,
      description: `${name} used in the ${subject.toUpperCase()} Lab for ${subcategory.toLowerCase()} learning activities.`,
      educationalPurpose: `Supports hands-on conceptual exploration of ${concept.toLowerCase()}.`,
      scientificConcept: concept,
      difficulty,
      equipmentType,
      icon,
      asset3dRef: null,
      available: qty > 0,
      totalQty: qty,
      availableQty: qty,
      unit,
      simulationSupport: sim,
      interactionType: interaction,
      compatibleExperiments: experiments,
      safetyLevel: safety,
      instructions: `Select ${name} to inspect its properties and pair it with compatible ${subject} lab experiments.`,
    };
  });
}

// === 1. PHYSICS LAB (58 items) ===
const PHYSICS_MECHANICS = buildGroup('physics', 'Mechanics', 'speedometer-outline', 'Mechanics Apparatus', [
  ['Simple pendulum', 'Oscillation', 'Harmonic motion and period T = 2π√(L/g)', 'beginner', 'simulated', 'configure', ['Simple Pendulum'], 10, 'set'],
  ['Compound pendulum', 'Oscillation', 'Rigid-body rotational oscillation', 'advanced', 'interactive_model', 'measure', ['Simple Pendulum'], 4, 'set'],
  ['Helical spring', 'Elasticity', 'Hooke’s law F = -kx', 'beginner', 'simulated', 'configure', ['Spring Mass'], 12, 'pcs'],
  ['Spring balance', 'Force', 'Weight and tension force measurement', 'beginner', 'interactive_model', 'measure', ['Friction Exploration'], 10, 'pcs'],
  ['Weight hanger', 'Mass', 'Suspended load attachment', 'beginner', 'interactive_model', 'assemble', ['Spring Mass'], 10, 'pcs'],
  ['Slotted weight set', 'Mass', 'Incremental mass calibration', 'beginner', 'interactive_model', 'configure', ['Spring Mass', 'Newton’s Laws'], 8, 'set'],
  ['Pulley', 'Simple Machines', 'Direction of tension and mechanical advantage', 'beginner', 'interactive_model', 'assemble', ['Newton’s Laws'], 10, 'pcs'],
  ['Double pulley', 'Simple Machines', 'Compound mechanical advantage', 'intermediate', 'interactive_model', 'assemble', ['Newton’s Laws'], 6, 'pcs'],
  ['Inclined plane', 'Kinematics', 'Gravity components and friction angle', 'intermediate', 'simulated', 'configure', ['Inclined Plane'], 6, 'set'],
  ['Friction block', 'Friction', 'Static and kinetic friction coefficients', 'beginner', 'simulated', 'configure', ['Friction Exploration'], 10, 'pcs'],
  ['Meter scale', 'Measurement', 'Linear length measurement', 'beginner', 'interactive_model', 'measure', ['Simple Pendulum'], 15, 'pcs'],
  ['Vernier caliper', 'Measurement', 'Precision internal/external length reading', 'intermediate', 'interactive_model', 'measure', ['Measurement Lab'], 8, 'pcs'],
  ['Micrometer screw gauge', 'Measurement', 'Sub-millimeter thickness measurement', 'intermediate', 'interactive_model', 'measure', ['Measurement Lab'], 8, 'pcs'],
  ['Stopwatch', 'Timing', 'Elapsed time interval measurement', 'beginner', 'simulated', 'measure', ['Simple Pendulum', 'Projectile Motion'], 12, 'pcs'],
  ['Digital weighing scale', 'Mass', 'Digital mass reading', 'beginner', 'interactive_model', 'measure', ['Newton’s Laws'], 6, 'pcs'],
  ['Beam balance', 'Mass', 'Comparative equilibrium weighing', 'beginner', 'reference', 'measure', ['Measurement Lab'], 4, 'pcs'],
  ['Projectile launcher simulation', 'Kinematics', '2D parabolic trajectory under gravity', 'intermediate', 'simulated', 'configure', ['Projectile Motion'], 6, 'unit'],
  ['Collision trolley', 'Momentum', 'Conservation of linear momentum', 'intermediate', 'interactive_model', 'configure', ['Collision Lab'], 6, 'pair'],
  ['Air track simulation', 'Momentum', 'Low-friction elastic/inelastic collisions', 'advanced', 'simulated', 'configure', ['Collision Lab'], 2, 'unit'],
  ['Rotational motion apparatus', 'Rotation', 'Angular velocity and moment of inertia', 'advanced', 'reference', 'inspect', ['Rotation Lab'], 2, 'set'],
]);

const PHYSICS_OPTICS = buildGroup('physics', 'Optics', 'sunny-outline', 'Optical Instrument', [
  ['Convex lens', 'Refraction', 'Converging lens image formation', 'beginner', 'simulated', 'configure', ['Convex Lens'], 10, 'pcs'],
  ['Concave lens', 'Refraction', 'Diverging lens virtual image formation', 'beginner', 'simulated', 'configure', ['Concave Lens'], 10, 'pcs'],
  ['Plane mirror', 'Reflection', 'Angle of incidence equals reflection', 'beginner', 'simulated', 'configure', ['Reflection Lab'], 10, 'pcs'],
  ['Concave mirror', 'Reflection', 'Converging spherical mirror focal length', 'intermediate', 'simulated', 'configure', ['Mirror Lab'], 8, 'pcs'],
  ['Convex mirror', 'Reflection', 'Diverging wide-field mirror optics', 'intermediate', 'simulated', 'configure', ['Mirror Lab'], 8, 'pcs'],
  ['Optical bench', 'Setup', 'Aligned object, lens, and screen track', 'beginner', 'interactive_model', 'assemble', ['Convex Lens', 'Concave Lens'], 6, 'set'],
  ['Lens holder', 'Mounting', 'Secure optical lens positioning', 'beginner', 'interactive_model', 'assemble', ['Convex Lens'], 12, 'pcs'],
  ['Mirror holder', 'Mounting', 'Vertical mirror alignment', 'beginner', 'interactive_model', 'assemble', ['Mirror Lab'], 12, 'pcs'],
  ['Light source', 'Illumination', 'Directional beam for ray diagrams', 'beginner', 'simulated', 'configure', ['Reflection Lab', 'Refraction Lab'], 8, 'unit'],
  ['Prism', 'Dispersion', 'Wavelength-dependent refraction spectrum', 'intermediate', 'interactive_model', 'inspect', ['Refraction Lab'], 6, 'pcs'],
  ['Glass slab', 'Refraction', 'Lateral displacement and Snell’s law', 'beginner', 'simulated', 'configure', ['Refraction Lab'], 8, 'pcs'],
  ['Diffraction grating', 'Wave Optics', 'Interference maxima and wavelength', 'advanced', 'reference', 'inspect', ['Wave Optics'], 4, 'pcs'],
  ['Polarizer', 'Polarization', 'Transverse light wave filtering', 'advanced', 'reference', 'inspect', ['Wave Optics'], 4, 'pair'],
  ['Screen', 'Imaging', 'Real image projection surface', 'beginner', 'interactive_model', 'assemble', ['Convex Lens'], 8, 'pcs'],
  ['Ray box', 'Illumination', 'Parallel light rays for tracing', 'beginner', 'simulated', 'configure', ['Reflection Lab'], 6, 'unit'],
  ['Optical fiber demonstration model', 'Total Internal Reflection', 'Guided light propagation in glass core', 'intermediate', 'reference', 'inspect', ['Refraction Lab'], 3, 'set'],
]);

const PHYSICS_EM = buildGroup('physics', 'Electricity and Magnetism', 'magnet-outline', 'EM Apparatus', [
  ['Ammeter', 'Measurement', 'Series electric current reading (A)', 'beginner', 'simulated', 'measure', ['Ohm’s Law', 'Series Circuit'], 8, 'pcs'],
  ['Voltmeter', 'Measurement', 'Parallel potential difference reading (V)', 'beginner', 'simulated', 'measure', ['Ohm’s Law', 'Parallel Circuit'], 8, 'pcs'],
  ['Galvanometer', 'Measurement', 'Small current detection and deflection', 'intermediate', 'interactive_model', 'measure', ['Induction Lab'], 6, 'pcs'],
  ['Rheostat', 'Control', 'Variable electrical resistance control', 'intermediate', 'interactive_model', 'configure', ['Ohm’s Law'], 6, 'pcs'],
  ['Resistance box', 'Resistance', 'Calibrated discrete resistance values', 'intermediate', 'interactive_model', 'configure', ['Ohm’s Law'], 6, 'box'],
  ['Resistor board', 'Resistance', 'Fixed resistor network exploration', 'beginner', 'simulated', 'configure', ['Series Circuit', 'Parallel Circuit'], 8, 'board'],
  ['Capacitor demonstration unit', 'Capacitance', 'Charge storage and RC behavior', 'intermediate', 'simulated', 'configure', ['RC Circuit'], 6, 'unit'],
  ['Bar magnet', 'Magnetism', 'Magnetic poles and dipole field lines', 'beginner', 'interactive_model', 'inspect', ['Magnetic Field'], 12, 'pair'],
  ['Electromagnet demonstration model', 'Electromagnetism', 'Current-induced magnetic field strength', 'intermediate', 'interactive_model', 'configure', ['Magnetic Field'], 6, 'set'],
  ['Magnetic field visualization board', 'Magnetism', 'Flux line pattern observation', 'beginner', 'interactive_model', 'inspect', ['Magnetic Field'], 6, 'board'],
  ['Basic circuit board', 'Circuits', 'Series/parallel loop exploration', 'beginner', 'simulated', 'assemble', ['Ohm’s Law'], 10, 'board'],
  ['Electrical power supply simulation', 'Power', 'Regulated low-voltage DC supply', 'beginner', 'simulated', 'configure', ['Ohm’s Law', 'Series Circuit'], 8, 'unit'],
]);

const PHYSICS_WAVES_THERMO = buildGroup('physics', 'Waves and Thermodynamics', 'pulse-outline', 'Wave / Thermo Apparatus', [
  ['Tuning fork', 'Sound', 'Pure acoustic pitch frequency', 'beginner', 'interactive_model', 'inspect', ['Sound Waves'], 10, 'pcs'],
  ['Resonance tube', 'Sound', 'Standing air-column harmonics', 'intermediate', 'reference', 'measure', ['Sound Waves'], 4, 'set'],
  ['Wave demonstration apparatus', 'Waves', 'Transverse and longitudinal motion', 'beginner', 'simulated', 'configure', ['Wave Motion'], 4, 'set'],
  ['Slinky spring', 'Waves', 'Compression wave propagation', 'beginner', 'interactive_model', 'inspect', ['Wave Motion'], 8, 'pcs'],
  ['Thermometer', 'Temperature', 'Thermal scale measurement (°C/K)', 'beginner', 'simulated', 'measure', ['Calorimetry'], 12, 'pcs'],
  ['Calorimeter', 'Heat', 'Heat transfer and specific heat', 'intermediate', 'interactive_model', 'measure', ['Calorimetry'], 6, 'set'],
  ['Heat conduction demonstration kit', 'Heat', 'Thermal conductivity comparison', 'intermediate', 'reference', 'inspect', ['Heat Transfer'], 4, 'kit'],
  ['Thermal expansion apparatus', 'Heat', 'Linear expansion with temperature', 'intermediate', 'reference', 'inspect', ['Heat Transfer'], 4, 'set'],
  ['Gas law simulation chamber', 'Thermodynamics', 'Pressure, volume, and temperature laws', 'intermediate', 'simulated', 'configure', ['Gas Laws'], 4, 'unit'],
  ['Radiation demonstration apparatus', 'Heat', 'Thermal emission and absorption surfaces', 'advanced', 'reference', 'inspect', ['Heat Transfer'], 3, 'set'],
]);

// === 2. CHEMISTRY LAB (48 items — SAFE EDUCATIONAL ONLY) ===
const CHEMISTRY_GLASSWARE = buildGroup('chemistry', 'Glassware', 'flask-outline', 'Laboratory Glassware', [
  ['Beaker 50 mL', 'Containment', 'Small-volume mixing and holding', 'beginner', 'interactive_model', 'configure', ['Solubility', 'pH Exploration'], 20, 'pcs'],
  ['Beaker 100 mL', 'Containment', 'Standard solution holding', 'beginner', 'interactive_model', 'configure', ['Solubility', 'Dilution'], 20, 'pcs'],
  ['Beaker 250 mL', 'Containment', 'General solution preparation', 'beginner', 'interactive_model', 'configure', ['Dilution', 'Conservation of Mass'], 18, 'pcs'],
  ['Beaker 500 mL', 'Containment', 'Larger-volume demonstration mixing', 'beginner', 'interactive_model', 'configure', ['Dilution'], 12, 'pcs'],
  ['Beaker 1000 mL', 'Containment', 'Bulk water/reference holding', 'beginner', 'interactive_model', 'configure', ['Dilution'], 6, 'pcs'],
  ['Conical flask', 'Mixing', 'Swirl-safe Erlenmeyer flask', 'beginner', 'interactive_model', 'configure', ['Acid-Base Concepts'], 16, 'pcs'],
  ['Volumetric flask', 'Precision', 'Exact solution volume calibration', 'intermediate', 'interactive_model', 'measure', ['Dilution'], 10, 'pcs'],
  ['Round-bottom flask', 'Heating Demo', 'Uniform conceptual heat distribution', 'intermediate', 'reference', 'inspect', ['Distillation Demo'], 8, 'pcs'],
  ['Test tube', 'Observation', 'Small sample visual observation', 'beginner', 'interactive_model', 'inspect', ['pH Exploration'], 30, 'pcs'],
  ['Boiling tube', 'Observation', 'Wider heat-resistant sample tube', 'beginner', 'reference', 'inspect', ['Solubility'], 20, 'pcs'],
  ['Measuring cylinder', 'Measurement', 'Graduated liquid volume reading (mL)', 'beginner', 'simulated', 'measure', ['Dilution'], 14, 'pcs'],
  ['Burette', 'Titration Demo', 'Controlled drop-wise volume delivery', 'intermediate', 'interactive_model', 'measure', ['Acid-Base Concepts'], 8, 'pcs'],
  ['Pipette', 'Transfer', 'Accurate fixed-volume transfer', 'beginner', 'interactive_model', 'measure', ['Dilution'], 12, 'pcs'],
  ['Dropper', 'Transfer', 'Small indicator drop addition', 'beginner', 'interactive_model', 'configure', ['pH Exploration'], 20, 'pcs'],
  ['Funnel', 'Transfer', 'Spill-free pouring and filtration', 'beginner', 'interactive_model', 'assemble', ['Filtration Demo'], 12, 'pcs'],
  ['Separating funnel', 'Separation', 'Immiscible layer separation demo', 'intermediate', 'reference', 'inspect', ['Separation Demo'], 4, 'pcs'],
  ['Watch glass', 'Surface', 'Evaporation and sample cover', 'beginner', 'interactive_model', 'inspect', ['Conservation of Mass'], 16, 'pcs'],
  ['Glass stirring rod', 'Mixing', 'Gentle solution homogenization', 'beginner', 'interactive_model', 'inspect', ['Solubility'], 18, 'pcs'],
  ['Reagent bottle', 'Storage', 'Labeled educational sample container', 'beginner', 'reference', 'inspect', ['Safety Basics'], 16, 'pcs'],
  ['Petri dish', 'Observation', 'Shallow crystal/sample observation dish', 'beginner', 'interactive_model', 'inspect', ['Chromatography Demo'], 16, 'pcs'],
]);

const CHEMISTRY_EQUIPMENT = buildGroup('chemistry', 'Measurement and Equipment', 'thermometer-outline', 'Analytical Equipment', [
  ['Analytical balance', 'Mass', 'High-precision mass measurement', 'intermediate', 'simulated', 'measure', ['Conservation of Mass'], 4, 'pcs'],
  ['Digital balance', 'Mass', 'General mass measurement (g)', 'beginner', 'simulated', 'measure', ['Conservation of Mass'], 8, 'pcs'],
  ['pH meter', 'Acidity', 'Digital pH scale measurement (0–14)', 'beginner', 'simulated', 'measure', ['pH Exploration'], 8, 'pcs'],
  ['Thermometer', 'Temperature', 'Solution temperature tracking', 'beginner', 'simulated', 'measure', ['Solubility'], 12, 'pcs'],
  ['Laboratory timer', 'Timing', 'Observation interval timing', 'beginner', 'simulated', 'measure', ['Solubility'], 8, 'pcs'],
  ['Hot plate simulation', 'Heating Demo', 'Idealized temperature control simulation', 'intermediate', 'simulated', 'configure', ['Solubility'], 4, 'unit'],
  ['Magnetic stirrer simulation', 'Mixing', 'Constant vortex mixing simulation', 'beginner', 'simulated', 'configure', ['Dilution'], 6, 'unit'],
  ['Water bath simulation', 'Heating Demo', 'Uniform gentle warming model', 'intermediate', 'reference', 'configure', ['Solubility'], 3, 'unit'],
  ['Distillation demonstration apparatus', 'Separation', 'Boiling/condensation phase-change model', 'intermediate', 'reference', 'inspect', ['Separation Demo'], 2, 'set'],
  ['Filtration apparatus', 'Separation', 'Solid-liquid physical separation', 'beginner', 'interactive_model', 'assemble', ['Separation Demo'], 6, 'set'],
  ['Centrifuge demonstration model', 'Separation', 'Rotational density separation concept', 'advanced', 'reference', 'inspect', ['Separation Demo'], 2, 'unit'],
  ['Microscale laboratory kit', 'Kit', 'Low-volume safe classroom observation kit', 'beginner', 'interactive_model', 'assemble', ['pH Exploration'], 8, 'kit'],
]);

const CHEMISTRY_MOLECULAR = buildGroup('chemistry', 'Molecular Learning', 'cube-outline', 'Molecular Model', [
  ['Atom model kit', 'Atomic Structure', 'Protons, neutrons, and electron counts', 'beginner', 'interactive_model', 'inspect', ['Periodic Table'], 10, 'kit'],
  ['Molecular model kit', 'Bonding', 'Ball-and-stick 3D molecule assembly', 'beginner', 'simulated', 'assemble', ['Molecular Explorer'], 12, 'kit'],
  ['Organic chemistry model kit', 'Organic', 'Carbon chain and functional group models', 'intermediate', 'interactive_model', 'assemble', ['Molecular Explorer'], 6, 'kit'],
  ['Crystal structure model', 'Solids', 'Lattice unit-cell symmetry', 'advanced', 'reference', 'inspect', ['Molecular Explorer'], 4, 'set'],
  ['Periodic table display', 'Reference', 'Elements, atomic numbers, and groups', 'beginner', 'simulated', 'inspect', ['Periodic Table'], 6, 'board'],
  ['Electron shell model', 'Atomic Structure', 'Bohr shell electron configuration', 'beginner', 'simulated', 'inspect', ['Periodic Table'], 8, 'model'],
  ['Molecular geometry model', 'VSEPR', 'Linear, bent, trigonal, tetrahedral shapes', 'intermediate', 'simulated', 'inspect', ['Molecular Explorer'], 6, 'set'],
  ['Bond visualization model', 'Bonding', 'Ionic and covalent electron sharing', 'beginner', 'simulated', 'inspect', ['Balanced Reactions'], 8, 'set'],
]);

const CHEMISTRY_SAFE_MATERIALS = buildGroup('chemistry', 'Safe Educational Materials', 'water-outline', 'Safe Demo Material', [
  ['Distilled water', 'Solvent', 'Neutral pH 7 reference solvent', 'beginner', 'simulated', 'configure', ['Dilution', 'pH Exploration'], 20, 'bottle'],
  ['Sodium chloride demonstration sample', 'Ionic Compound', 'Safe table-salt solubility & crystal model', 'beginner', 'simulated', 'configure', ['Solubility'], 12, 'jar'],
  ['Sugar demonstration sample', 'Molecular Solid', 'Safe sucrose dissolution comparison', 'beginner', 'simulated', 'configure', ['Solubility'], 12, 'jar'],
  ['Food-safe indicator demonstration kit', 'Indicators', 'Natural color-shift acid/base indicator demo', 'beginner', 'simulated', 'configure', ['pH Exploration'], 10, 'kit'],
  ['Universal indicator demonstration kit', 'Indicators', 'Full pH color spectrum comparison', 'beginner', 'simulated', 'configure', ['pH Exploration'], 10, 'kit'],
  ['Prepared pH reference samples', 'Reference', 'Safe simulated pH calibration standards', 'beginner', 'simulated', 'measure', ['pH Exploration'], 8, 'set'],
  ['Buffer solution demonstration kit', 'Equilibrium', 'Conceptual pH resistance to dilution', 'intermediate', 'reference', 'inspect', ['Acid-Base Concepts'], 6, 'kit'],
  ['Safe chromatography demonstration materials', 'Separation', 'Water-based ink pigment separation', 'beginner', 'interactive_model', 'inspect', ['Chromatography Demo'], 10, 'kit'],
]);

// === 3. BIOLOGY LAB (50 items) ===
const BIOLOGY_MICROSCOPY = buildGroup('biology', 'Microscopy', 'search-outline', 'Optical Microscope', [
  ['Compound microscope', 'Optical', 'Multi-lens cellular magnification', 'beginner', 'simulated', 'configure', ['Microscopy Lab'], 10, 'unit'],
  ['Stereo microscope', 'Dissecting', 'Low-magnification 3D specimen viewing', 'beginner', 'interactive_model', 'inspect', ['Microscopy Lab'], 4, 'unit'],
  ['Digital microscope', 'Digital', 'Screen-projected specimen inspection', 'intermediate', 'simulated', 'configure', ['Microscopy Lab'], 4, 'unit'],
  ['Microscope slides', 'Preparation', 'Flat glass specimen mounts', 'beginner', 'interactive_model', 'assemble', ['Microscopy Lab'], 50, 'pcs'],
  ['Cover slips', 'Preparation', 'Thin specimen protective covers', 'beginner', 'interactive_model', 'assemble', ['Microscopy Lab'], 50, 'pcs'],
  ['Prepared specimen slides', 'Specimens', 'Educational cell and tissue slide sets', 'beginner', 'simulated', 'inspect', ['Microscopy Lab', 'Cell Explorer'], 12, 'set'],
  ['Slide storage box', 'Storage', 'Organized slide protection case', 'beginner', 'reference', 'inspect', ['Microscopy Lab'], 6, 'box'],
  ['Eyepiece', 'Optics', 'Ocular magnification lens (10x)', 'beginner', 'interactive_model', 'configure', ['Microscopy Lab'], 12, 'pcs'],
  ['Objective lens set', 'Optics', '4x, 10x, 40x objective magnification turret', 'intermediate', 'simulated', 'configure', ['Microscopy Lab'], 10, 'set'],
  ['Microscope stage', 'Mechanics', 'X-Y specimen positioning platform', 'beginner', 'interactive_model', 'configure', ['Microscopy Lab'], 10, 'pcs'],
]);

const BIOLOGY_CELL = buildGroup('biology', 'Cell Biology', 'ellipse-outline', 'Cell Model', [
  ['Animal cell 3D model', 'Eukaryote', 'Nucleus, mitochondria, and membrane structure', 'beginner', 'simulated', 'inspect', ['Cell Explorer'], 8, 'model'],
  ['Plant cell 3D model', 'Eukaryote', 'Cell wall, chloroplasts, and central vacuole', 'beginner', 'simulated', 'inspect', ['Cell Explorer'], 8, 'model'],
  ['Nucleus model', 'Organelle', 'Genetic material and nuclear envelope', 'beginner', 'interactive_model', 'inspect', ['Cell Explorer'], 6, 'model'],
  ['Mitochondria model', 'Organelle', 'Cellular ATP energy production', 'beginner', 'interactive_model', 'inspect', ['Cell Explorer'], 6, 'model'],
  ['Ribosome model', 'Organelle', 'Protein synthesis site concept', 'intermediate', 'interactive_model', 'inspect', ['Cell Explorer'], 6, 'model'],
  ['Chloroplast model', 'Organelle', 'Photosynthesis light-energy conversion', 'beginner', 'interactive_model', 'inspect', ['Cell Explorer'], 6, 'model'],
  ['Cell membrane model', 'Structure', 'Phospholipid bilayer selective transport', 'intermediate', 'interactive_model', 'inspect', ['Cell Explorer'], 6, 'model'],
  ['DNA double helix model', 'Genetics', 'Base pairing (A-T, C-G) double strand', 'beginner', 'simulated', 'inspect', ['Genetics Lab'], 8, 'model'],
  ['RNA structure model', 'Genetics', 'Single-stranded genetic messenger concept', 'intermediate', 'interactive_model', 'inspect', ['Genetics Lab'], 6, 'model'],
  ['Chromosome model', 'Genetics', 'Condensed DNA inheritance units', 'intermediate', 'interactive_model', 'inspect', ['Genetics Lab'], 6, 'model'],
]);

const BIOLOGY_ANATOMY = buildGroup('biology', 'Anatomy', 'body-outline', 'Anatomy Model', [
  ['Human skeleton model', 'Skeletal', 'Major bones, joints, and protection', 'beginner', 'interactive_model', 'inspect', ['Human Anatomy'], 4, 'model'],
  ['Human heart model', 'Circulatory', 'Four chambers and blood flow direction', 'beginner', 'simulated', 'inspect', ['Human Anatomy'], 6, 'model'],
  ['Human brain model', 'Nervous', 'Major lobes and neural control regions', 'intermediate', 'interactive_model', 'inspect', ['Human Anatomy'], 4, 'model'],
  ['Human eye model', 'Sensory', 'Cornea, lens, and retina image focus', 'intermediate', 'interactive_model', 'inspect', ['Human Anatomy'], 6, 'model'],
  ['Human ear model', 'Sensory', 'Sound vibration to nerve signal pathway', 'intermediate', 'interactive_model', 'inspect', ['Human Anatomy'], 4, 'model'],
  ['Human lung model', 'Respiratory', 'Gas exchange and breathing mechanics', 'beginner', 'interactive_model', 'inspect', ['Human Anatomy'], 6, 'model'],
  ['Digestive system model', 'Digestive', 'Nutrient breakdown and absorption path', 'beginner', 'interactive_model', 'inspect', ['Human Anatomy'], 4, 'model'],
  ['Circulatory system model', 'Circulatory', 'Arteries, veins, and capillary transport', 'beginner', 'interactive_model', 'inspect', ['Human Anatomy'], 4, 'model'],
  ['Nervous system model', 'Nervous', 'Central and peripheral nerve pathways', 'intermediate', 'interactive_model', 'inspect', ['Human Anatomy'], 4, 'model'],
  ['Muscular system model', 'Muscular', 'Voluntary and involuntary muscle groups', 'intermediate', 'reference', 'inspect', ['Human Anatomy'], 4, 'model'],
  ['Plant anatomy model', 'Botany', 'Xylem, phloem, and vascular tissues', 'beginner', 'interactive_model', 'inspect', ['Botany Lab'], 6, 'model'],
]);

const BIOLOGY_BOTANY_ECOLOGY = buildGroup('biology', 'Botany and Ecology', 'leaf-outline', 'Ecology Kit', [
  ['Leaf specimen collection', 'Botany', 'Stomata, veins, and leaf morphology', 'beginner', 'interactive_model', 'inspect', ['Botany Lab'], 10, 'set'],
  ['Root structure model', 'Botany', 'Taproot and fibrous water absorption', 'beginner', 'interactive_model', 'inspect', ['Botany Lab'], 6, 'model'],
  ['Flower structure model', 'Botany', 'Pollination and reproductive anatomy', 'beginner', 'interactive_model', 'inspect', ['Botany Lab'], 8, 'model'],
  ['Seed structure model', 'Botany', 'Cotyledon and germination basics', 'beginner', 'interactive_model', 'inspect', ['Botany Lab'], 8, 'model'],
  ['Plant growth demonstration kit', 'Botany', 'Light, water, and nutrient growth factors', 'beginner', 'reference', 'inspect', ['Botany Lab'], 6, 'kit'],
  ['Ecosystem visualization model', 'Ecology', 'Biotic and abiotic interactions', 'beginner', 'simulated', 'inspect', ['Ecology Explorer'], 4, 'model'],
  ['Food chain demonstration board', 'Ecology', 'Energy flow across trophic levels', 'beginner', 'simulated', 'inspect', ['Ecology Explorer'], 6, 'board'],
  ['Water cycle model', 'Ecology', 'Evaporation, condensation, precipitation', 'beginner', 'interactive_model', 'inspect', ['Ecology Explorer'], 4, 'model'],
  ['Soil sample observation kit', 'Ecology', 'Texture, layers, and drainage comparison', 'beginner', 'reference', 'inspect', ['Ecology Explorer'], 6, 'kit'],
]);

const BIOLOGY_GENERAL = buildGroup('biology', 'General Biology Equipment', 'medkit-outline', 'General Lab Tool', [
  ['Digital weighing balance', 'Measurement', 'Specimen mass reading', 'beginner', 'interactive_model', 'measure', ['General Lab'], 6, 'pcs'],
  ['Laboratory thermometer', 'Measurement', 'Temperature monitoring', 'beginner', 'interactive_model', 'measure', ['General Lab'], 10, 'pcs'],
  ['Measuring cylinder', 'Measurement', 'Liquid volume measurement', 'beginner', 'interactive_model', 'measure', ['General Lab'], 10, 'pcs'],
  ['Petri dishes', 'Observation', 'Safe sample observation container', 'beginner', 'interactive_model', 'inspect', ['Microscopy Lab'], 20, 'pcs'],
  ['Specimen containers', 'Storage', 'Sealed non-hazardous sample jars', 'beginner', 'reference', 'inspect', ['General Lab'], 20, 'pcs'],
  ['Dissecting microscope', 'Microscopy', 'Surface feature observation', 'intermediate', 'reference', 'inspect', ['Microscopy Lab'], 4, 'unit'],
  ['Forceps', 'Handling', 'Fine specimen placement tool', 'beginner', 'interactive_model', 'assemble', ['Microscopy Lab'], 12, 'pcs'],
  ['Prepared educational specimen collection', 'Specimens', 'Safe classroom model specimens', 'beginner', 'reference', 'inspect', ['General Lab'], 6, 'set'],
  ['Biological chart collection', 'Reference', 'Annotated anatomy and cell diagrams', 'beginner', 'reference', 'inspect', ['Human Anatomy'], 10, 'set'],
  ['Digital anatomy display', 'Reference', 'Interactive organ-system reference view', 'beginner', 'interactive_model', 'inspect', ['Human Anatomy'], 2, 'unit'],
]);

// === 4. ELECTRONICS LAB (50 items) ===
const ELEC_COMPONENTS = buildGroup('electronics', 'Basic Components', 'hardware-chip-outline', 'Electronic Component', [
  ['Resistor assortment', 'Passive', 'Current limitation and Ohm’s law', 'beginner', 'simulated', 'assemble', ['Ohm’s Law', 'Series Circuit'], 20, 'kit'],
  ['Variable resistor', 'Passive', 'Adjustable resistance value', 'beginner', 'simulated', 'configure', ['Ohm’s Law'], 12, 'pcs'],
  ['Potentiometer', 'Passive', 'Voltage divider rotary knob', 'beginner', 'simulated', 'configure', ['Voltage Division'], 12, 'pcs'],
  ['LED assortment', 'Optoelectronic', 'Light-emitting diode forward bias', 'beginner', 'simulated', 'assemble', ['LED Circuit'], 30, 'kit'],
  ['Diode', 'Semiconductor', 'One-way current conduction', 'intermediate', 'simulated', 'assemble', ['Diode Concepts'], 20, 'pcs'],
  ['Capacitor assortment', 'Passive', 'Charge storage and filtering', 'intermediate', 'simulated', 'assemble', ['RC Circuit'], 20, 'kit'],
  ['Ceramic capacitor', 'Passive', 'High-frequency decoupling capacitor', 'intermediate', 'interactive_model', 'assemble', ['RC Circuit'], 25, 'pcs'],
  ['Electrolytic capacitor', 'Passive', 'Polarized higher-capacitance storage', 'intermediate', 'interactive_model', 'assemble', ['RC Circuit'], 16, 'pcs'],
  ['Transistor', 'Semiconductor', 'Current switching and amplification', 'intermediate', 'interactive_model', 'assemble', ['Switching Lab'], 16, 'pcs'],
  ['MOSFET', 'Semiconductor', 'Voltage-controlled power switch', 'advanced', 'reference', 'inspect', ['Switching Lab'], 10, 'pcs'],
  ['Inductor', 'Passive', 'Magnetic energy storage coil', 'advanced', 'reference', 'inspect', ['EM Concepts'], 10, 'pcs'],
  ['Switch', 'Control', 'Open/closed circuit loop toggle', 'beginner', 'simulated', 'configure', ['LED Circuit'], 15, 'pcs'],
  ['Push button', 'Control', 'Momentary contact input switch', 'beginner', 'simulated', 'configure', ['Logic Circuit'], 20, 'pcs'],
  ['Relay', 'Control', 'Electromagnetic isolated switching', 'intermediate', 'reference', 'inspect', ['Switching Lab'], 8, 'pcs'],
  ['Buzzer', 'Output', 'Simple audible alert indicator', 'beginner', 'interactive_model', 'assemble', ['LED Circuit'], 10, 'pcs'],
  ['Breadboard', 'Prototyping', 'Solderless node connection grid', 'beginner', 'simulated', 'assemble', ['Series Circuit', 'Parallel Circuit'], 15, 'board'],
  ['Jumper wires', 'Wiring', 'Flexible breadboard interconnections', 'beginner', 'simulated', 'assemble', ['Series Circuit'], 30, 'set'],
  ['Connector assortment', 'Wiring', 'Modular headers and wire clips', 'beginner', 'reference', 'assemble', ['Prototyping Lab'], 10, 'kit'],
]);

const ELEC_ICS = buildGroup('electronics', 'Integrated Circuits and Boards', 'grid-outline', 'IC / Dev Board', [
  ['Logic gate IC collection', 'Digital', 'AND, OR, NOT, NAND, XOR logic gates', 'intermediate', 'interactive_model', 'assemble', ['Logic Circuit'], 8, 'set'],
  ['Timer IC', 'Analog/Digital', 'Pulse and oscillation generation concept', 'intermediate', 'reference', 'inspect', ['Timer Lab'], 10, 'pcs'],
  ['Operational amplifier IC', 'Analog', 'Differential voltage amplification', 'advanced', 'reference', 'inspect', ['Analog Lab'], 8, 'pcs'],
  ['Microcontroller development board', 'Embedded', 'Programmable I/O learning controller', 'intermediate', 'interactive_model', 'configure', ['Embedded Lab'], 8, 'board'],
  ['Arduino-compatible learning board', 'Embedded', 'Beginner microcontroller prototyping', 'beginner', 'interactive_model', 'code', ['Embedded Lab'], 8, 'board'],
  ['ESP32-compatible learning board', 'Embedded', 'Wi-Fi/BLE IoT learning controller', 'intermediate', 'reference', 'code', ['IoT Lab'], 6, 'board'],
  ['Sensor interface board', 'Interface', 'Breakout headers for analog/digital sensors', 'intermediate', 'reference', 'assemble', ['Sensor Lab'], 6, 'board'],
  ['Motor driver board', 'Power', 'H-bridge bidirectional motor control', 'intermediate', 'interactive_model', 'configure', ['Robotics Interface'], 6, 'board'],
]);

const ELEC_INSTRUMENTS = buildGroup('electronics', 'Testing Instruments', 'analytics-outline', 'Virtual Instrument', [
  ['Digital multimeter', 'Measurement', 'Voltage, current, and resistance meter', 'beginner', 'simulated', 'measure', ['Ohm’s Law', 'Series Circuit'], 10, 'unit'],
  ['Oscilloscope', 'Waveform', 'Time-domain voltage waveform display', 'intermediate', 'simulated', 'measure', ['RC Circuit', 'Wave Lab'], 4, 'unit'],
  ['Function generator', 'Signal', 'Sine, square, and triangle test signals', 'intermediate', 'reference', 'configure', ['Wave Lab'], 4, 'unit'],
  ['Bench power supply simulation', 'Power', 'Variable regulated DC voltage source', 'beginner', 'simulated', 'configure', ['Ohm’s Law', 'LED Circuit'], 8, 'unit'],
  ['Logic analyzer', 'Digital', 'Multi-channel digital timing capture', 'advanced', 'reference', 'measure', ['Logic Circuit'], 2, 'unit'],
  ['Frequency counter', 'Measurement', 'Periodic signal frequency readout (Hz)', 'intermediate', 'reference', 'measure', ['Wave Lab'], 3, 'unit'],
  ['Component tester', 'Diagnostics', 'Passive/semiconductor value check', 'beginner', 'reference', 'measure', ['Component Lab'], 4, 'unit'],
  ['Breadboard power module', 'Power', 'Dual 3.3V / 5V rail supply module', 'beginner', 'interactive_model', 'configure', ['Breadboard Lab'], 10, 'pcs'],
]);

const ELEC_SENSORS = buildGroup('electronics', 'Sensors', 'radio-outline', 'Sensor Module', [
  ['Temperature sensor', 'Environment', 'Ambient temperature to voltage signal', 'beginner', 'interactive_model', 'measure', ['Sensor Lab'], 10, 'pcs'],
  ['Light sensor', 'Optical', 'Light-dependent resistor (LDR) response', 'beginner', 'interactive_model', 'measure', ['Sensor Lab'], 10, 'pcs'],
  ['Ultrasonic sensor', 'Distance', 'Echo time-of-flight range measurement', 'intermediate', 'simulated', 'measure', ['Obstacle Avoidance'], 8, 'pcs'],
  ['Motion sensor', 'Detection', 'Passive infrared motion trigger concept', 'beginner', 'reference', 'inspect', ['Sensor Lab'], 6, 'pcs'],
  ['Humidity sensor', 'Environment', 'Relative humidity reading concept', 'intermediate', 'reference', 'measure', ['Sensor Lab'], 6, 'pcs'],
  ['Sound sensor', 'Acoustic', 'Ambient sound amplitude detection', 'beginner', 'reference', 'inspect', ['Sensor Lab'], 6, 'pcs'],
  ['Pressure sensor', 'Environment', 'Barometric pressure sensing concept', 'intermediate', 'reference', 'measure', ['Sensor Lab'], 4, 'pcs'],
  ['Accelerometer', 'Motion', '3-axis linear acceleration sensing', 'intermediate', 'reference', 'measure', ['Motion Lab'], 6, 'pcs'],
  ['Gyroscope', 'Motion', 'Angular rotation rate sensing', 'intermediate', 'reference', 'measure', ['Motion Lab'], 6, 'pcs'],
  ['Distance sensor', 'Distance', 'Optical proximity range concept', 'beginner', 'interactive_model', 'measure', ['Obstacle Avoidance'], 8, 'pcs'],
]);

const ELEC_TRAINERS = buildGroup('electronics', 'Circuit Learning', 'albums-outline', 'Trainer Board', [
  ['Series circuit board', 'Trainer', 'Shared current and additive resistance', 'beginner', 'simulated', 'assemble', ['Series Circuit'], 8, 'board'],
  ['Parallel circuit board', 'Trainer', 'Shared voltage and branch currents', 'beginner', 'simulated', 'assemble', ['Parallel Circuit'], 8, 'board'],
  ['LED circuit trainer', 'Trainer', 'Safe resistor-limited LED design', 'beginner', 'simulated', 'assemble', ['LED Circuit'], 8, 'board'],
  ['Logic circuit trainer', 'Trainer', 'Truth table and Boolean gate testing', 'intermediate', 'interactive_model', 'assemble', ['Logic Circuit'], 4, 'board'],
  ['Digital electronics trainer', 'Trainer', 'Counters, flip-flops, and registers', 'advanced', 'reference', 'inspect', ['Digital Lab'], 3, 'board'],
  ['Solderless prototyping station', 'Workstation', 'Combined breadboard and meter bench', 'beginner', 'interactive_model', 'assemble', ['Breadboard Lab'], 6, 'set'],
]);

// === 5. ROBOTICS LAB (40 items) ===
const ROBO_STRUCTURES = buildGroup('robotics', 'Robot Structures', 'construct-outline', 'Mechanical Part', [
  ['Two-wheel robot chassis', 'Chassis', 'Differential drive base frame', 'beginner', 'simulated', 'assemble', ['Robot Builder'], 8, 'set'],
  ['Four-wheel robot chassis', 'Chassis', 'Stable four-wheel rover base', 'beginner', 'interactive_model', 'assemble', ['Robot Builder'], 6, 'set'],
  ['Robotic arm', 'Manipulator', 'Multi-joint articulated arm simulation', 'intermediate', 'simulated', 'configure', ['Arm Control'], 4, 'set'],
  ['Robotic gripper', 'End Effector', 'Open/close grasping mechanism', 'intermediate', 'interactive_model', 'configure', ['Object Sorting'], 6, 'pcs'],
  ['Mechanical joint assembly', 'Joints', 'Rotational hinge and pivot motion', 'beginner', 'interactive_model', 'assemble', ['Arm Control'], 10, 'set'],
  ['Gear assembly', 'Transmission', 'Torque and speed ratio conversion', 'intermediate', 'interactive_model', 'assemble', ['Mechanics Lab'], 8, 'set'],
  ['Pulley assembly', 'Transmission', 'Belt-driven rotational power transfer', 'beginner', 'interactive_model', 'assemble', ['Mechanics Lab'], 8, 'set'],
  ['Wheel and axle kit', 'Mobility', 'Rolling traction and axle alignment', 'beginner', 'simulated', 'assemble', ['Robot Movement'], 10, 'kit'],
  ['Caster wheel', 'Mobility', 'Low-friction balancing support wheel', 'beginner', 'interactive_model', 'assemble', ['Robot Builder'], 10, 'pcs'],
  ['Structural frame kit', 'Frame', 'Modular brackets and mounting beams', 'beginner', 'interactive_model', 'assemble', ['Robot Builder'], 8, 'kit'],
]);

const ROBO_MOTORS = buildGroup('robotics', 'Motors and Movement', 'cog-outline', 'Actuator', [
  ['DC motor', 'Actuation', 'Continuous rotational speed control', 'beginner', 'simulated', 'configure', ['Robot Movement'], 12, 'pcs'],
  ['Servo motor', 'Actuation', 'Precise angular position control', 'beginner', 'simulated', 'configure', ['Arm Control'], 10, 'pcs'],
  ['Stepper motor', 'Actuation', 'Discrete stepped angular rotation', 'intermediate', 'reference', 'configure', ['Precision Control'], 6, 'pcs'],
  ['Gear motor', 'Actuation', 'Geared high-torque drive motor', 'beginner', 'interactive_model', 'configure', ['Robot Movement'], 10, 'pcs'],
  ['Motor driver', 'Control', 'PWM speed and direction electronics', 'intermediate', 'interactive_model', 'assemble', ['Robot Movement'], 8, 'pcs'],
  ['Wheel encoder', 'Feedback', 'Odometry pulse counting for distance', 'intermediate', 'reference', 'measure', ['Navigation Lab'], 8, 'pcs'],
  ['Linear actuator demonstration model', 'Actuation', 'Rotational-to-linear push/pull motion', 'advanced', 'reference', 'inspect', ['Arm Control'], 3, 'unit'],
]);

const ROBO_CONTROLLERS = buildGroup('robotics', 'Controllers', 'hardware-chip-outline', 'Controller Board', [
  ['Microcontroller board', 'Compute', 'Embedded loop execution controller', 'beginner', 'interactive_model', 'code', ['Block Programming'], 8, 'board'],
  ['Robotics controller board', 'Compute', 'Dedicated servo/motor/sensor hub', 'intermediate', 'simulated', 'code', ['Obstacle Avoidance'], 6, 'board'],
  ['Motor controller', 'Control', 'Closed-loop motor speed regulation', 'intermediate', 'interactive_model', 'configure', ['Robot Movement'], 6, 'board'],
  ['Wireless communication module', 'Comms', 'Remote telemetry command concept', 'intermediate', 'reference', 'inspect', ['Telemetry Lab'], 6, 'pcs'],
  ['Sensor interface board', 'Interface', 'Multi-sensor signal aggregation hub', 'beginner', 'interactive_model', 'assemble', ['Sensor Missions'], 6, 'board'],
]);

const ROBO_SENSORS = buildGroup('robotics', 'Sensors', 'radio-outline', 'Robot Sensor', [
  ['Ultrasonic sensor', 'Distance', 'Echo obstacle detection', 'beginner', 'simulated', 'measure', ['Obstacle Avoidance'], 10, 'pcs'],
  ['Infrared sensor', 'Proximity', 'Short-range reflective object detection', 'beginner', 'interactive_model', 'measure', ['Line Following'], 10, 'pcs'],
  ['Line tracking sensor', 'Navigation', 'Dark/light contrast line following', 'beginner', 'simulated', 'measure', ['Line Following'], 8, 'pcs'],
  ['Touch sensor', 'Contact', 'Bumper collision switch feedback', 'beginner', 'interactive_model', 'measure', ['Obstacle Avoidance'], 10, 'pcs'],
  ['Color sensor', 'Optics', 'Surface color sorting detection', 'intermediate', 'simulated', 'measure', ['Object Sorting'], 6, 'pcs'],
  ['Distance sensor', 'Distance', 'Forward range estimation', 'beginner', 'simulated', 'measure', ['Obstacle Avoidance'], 8, 'pcs'],
  ['Temperature sensor', 'Environment', 'Thermal telemetry feedback', 'beginner', 'reference', 'measure', ['Sensor Missions'], 6, 'pcs'],
  ['Gyroscope', 'Orientation', 'Heading and turn-rate feedback', 'intermediate', 'reference', 'measure', ['Navigation Lab'], 6, 'pcs'],
  ['Accelerometer', 'Motion', 'Tilt and impact sensing', 'intermediate', 'reference', 'measure', ['Navigation Lab'], 6, 'pcs'],
  ['Camera sensor model', 'Vision', 'Conceptual optical frame input', 'advanced', 'reference', 'inspect', ['Vision Concepts'], 4, 'unit'],
]);

const ROBO_DEV = buildGroup('robotics', 'Robotics Development', 'desktop-outline', 'Simulation Tool', [
  ['Robotic arm control panel', 'Control', 'Joint angle slider control console', 'intermediate', 'simulated', 'configure', ['Arm Control'], 4, 'unit'],
  ['Robot navigation map', 'Navigation', '2D obstacle grid map', 'beginner', 'simulated', 'configure', ['Navigation Lab'], 4, 'unit'],
  ['Path planning visualization', 'Algorithms', 'Waypoint and route search concepts', 'intermediate', 'simulated', 'configure', ['Navigation Lab'], 4, 'unit'],
  ['Robot simulation workstation', 'Simulation', 'Integrated virtual robot arena', 'beginner', 'simulated', 'code', ['Obstacle Avoidance'], 4, 'unit'],
  ['Sensor visualization panel', 'Telemetry', 'Live simulated distance/state display', 'beginner', 'simulated', 'measure', ['Sensor Missions'], 4, 'unit'],
  ['Autonomous navigation simulator', 'Navigation', 'Rule-based avoidance mission runner', 'intermediate', 'simulated', 'code', ['Obstacle Avoidance'], 4, 'unit'],
  ['Robot programming terminal', 'Programming', 'Block sequence command builder', 'beginner', 'simulated', 'code', ['Block Programming'], 6, 'unit'],
  ['Mechanical assembly workstation', 'Assembly', 'Part layout and inspection bench', 'beginner', 'interactive_model', 'assemble', ['Robot Builder'], 4, 'set'],
]);

// === 6. CODING LAB (30 items) ===
const CODING_COMPUTING = buildGroup('coding', 'Computing Equipment', 'laptop-outline', 'Computing Hardware', [
  ['Development workstation', 'Workstation', 'Software engineering environment', 'beginner', 'interactive_model', 'code', ['Web Sandbox'], 10, 'unit'],
  ['Laptop model', 'Mobile', 'Portable coding workstation concept', 'beginner', 'reference', 'inspect', ['Hardware Basics'], 8, 'unit'],
  ['Desktop computer model', 'Desktop', 'Tower/CPU/RAM/storage architecture', 'beginner', 'reference', 'inspect', ['Hardware Basics'], 6, 'unit'],
  ['Monitor', 'Display', 'Dual-pane editor and preview screen', 'beginner', 'reference', 'inspect', ['Hardware Basics'], 12, 'pcs'],
  ['Keyboard', 'Input', 'Coding shortcut and text input', 'beginner', 'reference', 'inspect', ['Hardware Basics'], 12, 'pcs'],
  ['Mouse', 'Input', 'Pointer interaction tool', 'beginner', 'reference', 'inspect', ['Hardware Basics'], 12, 'pcs'],
  ['Graphics tablet', 'Input', 'Digital diagram and sketch input', 'intermediate', 'reference', 'inspect', ['UI Design'], 4, 'pcs'],
  ['Raspberry Pi-compatible learning board', 'Embedded', 'Single-board Linux learning computer', 'intermediate', 'reference', 'code', ['Embedded Basics'], 6, 'board'],
  ['Microcontroller programming board', 'Embedded', 'Firmware upload learning board', 'intermediate', 'reference', 'code', ['Embedded Basics'], 6, 'board'],
  ['Network switch demonstration model', 'Networking', 'LAN packet switching concept', 'intermediate', 'reference', 'inspect', ['Networking Lab'], 4, 'unit'],
]);

const CODING_TOOLS = buildGroup('coding', 'Software Development Tools', 'code-slash-outline', 'Developer Tool', [
  ['Code editor', 'Editing', 'Sandboxed HTML/CSS/JS source editing', 'beginner', 'simulated', 'code', ['Web Sandbox'], 10, 'tool'],
  ['Terminal', 'CLI', 'Command workflow learning console', 'intermediate', 'reference', 'code', ['CLI Basics'], 10, 'tool'],
  ['Debugger', 'Debugging', 'Error tracing and step inspection', 'intermediate', 'simulated', 'code', ['Debugging Drills'], 10, 'tool'],
  ['Git visualization tool', 'Version Control', 'Branch, commit, and merge graph concepts', 'intermediate', 'reference', 'inspect', ['Git Basics'], 6, 'tool'],
  ['Database explorer', 'Data', 'Table, schema, and query concepts', 'intermediate', 'reference', 'inspect', ['Database Basics'], 6, 'tool'],
  ['API testing console', 'Web', 'HTTP request/response inspection', 'intermediate', 'reference', 'code', ['API Basics'], 6, 'tool'],
  ['Algorithm visualization screen', 'Algorithms', 'Step-by-step sorting and search views', 'beginner', 'interactive_model', 'inspect', ['Algorithms Lab'], 6, 'tool'],
  ['Flowchart builder', 'Logic', 'Visual conditional and loop planning', 'beginner', 'interactive_model', 'assemble', ['Logic Lab'], 8, 'tool'],
  ['Data structure explorer', 'Data Structures', 'Stacks, queues, trees, and graphs', 'intermediate', 'interactive_model', 'inspect', ['Algorithms Lab'], 6, 'tool'],
  ['Python execution environment', 'Runtime', 'Python syntax & conceptual exercises', 'beginner', 'reference', 'code', ['Python Exercises'], 10, 'tool'],
]);

const CODING_ENVS = buildGroup('coding', 'Learning Environments', 'terminal-outline', 'Learning Environment', [
  ['Python practice workstation', 'Language', 'Beginner Python problem-solving track', 'beginner', 'reference', 'code', ['Python Exercises'], 10, 'env'],
  ['JavaScript practice workstation', 'Language', 'Sandboxed live JS execution track', 'beginner', 'simulated', 'code', ['Web Sandbox'], 10, 'env'],
  ['HTML/CSS playground', 'Web', 'Live sandboxed layout & styling preview', 'beginner', 'simulated', 'code', ['Web Sandbox'], 10, 'env'],
  ['C/C++ learning environment', 'Language', 'Compiled systems-programming concepts', 'advanced', 'reference', 'code', ['Systems Basics'], 6, 'env'],
  ['Robotics programming environment', 'Robotics', 'Visual block sequence logic', 'beginner', 'simulated', 'code', ['Block Programming'], 6, 'env'],
  ['Web development workstation', 'Web', 'Responsive frontend engineering track', 'intermediate', 'simulated', 'code', ['Web Sandbox'], 8, 'env'],
  ['Artificial intelligence learning workstation', 'AI', 'Conceptual ML & prompt engineering', 'intermediate', 'reference', 'inspect', ['AI Concepts'], 6, 'env'],
  ['Computer networking simulator', 'Networking', 'HTTP, DNS, and routing basics', 'intermediate', 'reference', 'inspect', ['Networking Lab'], 4, 'env'],
  ['Database learning environment', 'Data', 'Relational modeling and SQL basics', 'intermediate', 'reference', 'code', ['Database Basics'], 4, 'env'],
  ['Software testing workstation', 'QA', 'Unit tests and assertion writing', 'intermediate', 'reference', 'code', ['Testing Basics'], 6, 'env'],
]);

export const SUBJECT_INVENTORY_CATALOG: SubjectInventoryItem[] = [
  ...PHYSICS_MECHANICS,
  ...PHYSICS_OPTICS,
  ...PHYSICS_EM,
  ...PHYSICS_WAVES_THERMO,
  ...CHEMISTRY_GLASSWARE,
  ...CHEMISTRY_EQUIPMENT,
  ...CHEMISTRY_MOLECULAR,
  ...CHEMISTRY_SAFE_MATERIALS,
  ...BIOLOGY_MICROSCOPY,
  ...BIOLOGY_CELL,
  ...BIOLOGY_ANATOMY,
  ...BIOLOGY_BOTANY_ECOLOGY,
  ...BIOLOGY_GENERAL,
  ...ELEC_COMPONENTS,
  ...ELEC_ICS,
  ...ELEC_INSTRUMENTS,
  ...ELEC_SENSORS,
  ...ELEC_TRAINERS,
  ...ROBO_STRUCTURES,
  ...ROBO_MOTORS,
  ...ROBO_CONTROLLERS,
  ...ROBO_SENSORS,
  ...ROBO_DEV,
  ...CODING_COMPUTING,
  ...CODING_TOOLS,
  ...CODING_ENVS,
];

export function filterSubjectInventory(params: {
  subject?: InventorySubject | 'all';
  category?: string | 'all';
  search?: string;
  sortBy?: 'name' | 'category' | 'availability';
}): SubjectInventoryItem[] {
  const q = (params.search ?? '').trim().toLowerCase();
  const filtered = SUBJECT_INVENTORY_CATALOG.filter((item) => {
    if (params.subject && params.subject !== 'all' && item.subject !== params.subject) return false;
    if (params.category && params.category !== 'all' && item.category !== params.category) return false;
    if (
      q &&
      !item.name.toLowerCase().includes(q) &&
      !item.category.toLowerCase().includes(q) &&
      !item.scientificConcept.toLowerCase().includes(q) &&
      !item.subcategory.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  const sortBy = params.sortBy ?? 'name';
  return [...filtered].sort((a, b) => {
    if (sortBy === 'category') return a.category.localeCompare(b.category) || a.name.localeCompare(b.name);
    if (sortBy === 'availability') return b.availableQty - a.availableQty || a.name.localeCompare(b.name);
    return a.name.localeCompare(b.name);
  });
}

export function getSubjectInventoryStats() {
  const bySubject: Record<InventorySubject, number> = {
    physics: 0,
    chemistry: 0,
    biology: 0,
    electronics: 0,
    robotics: 0,
    coding: 0,
  };
  let simulatedCount = 0;
  let interactiveCount = 0;
  let referenceCount = 0;
  let with3dAssets = 0;

  for (const item of SUBJECT_INVENTORY_CATALOG) {
    bySubject[item.subject] += 1;
    if (item.simulationSupport === 'simulated') simulatedCount += 1;
    else if (item.simulationSupport === 'interactive_model') interactiveCount += 1;
    else referenceCount += 1;
    if (item.asset3dRef) with3dAssets += 1;
  }

  return {
    total: SUBJECT_INVENTORY_CATALOG.length,
    bySubject,
    simulatedCount,
    interactiveCount,
    referenceCount,
    with3dAssets,
    awaiting3dAssets: SUBJECT_INVENTORY_CATALOG.length - with3dAssets,
  };
}
