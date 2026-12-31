export type VisualFormat =
  | 'simulation'
  | 'diagram'
  | 'graph'
  | 'flowchart'
  | 'timeline'
  | 'model_viewer'
  | 'equation';

export interface StructuredVisualPlan {
  format: VisualFormat;
  subject: string;
  title: string;
  whyChosen: string;
  steps: { label: string; detail: string }[];
}

export function classifyVisualExplanation(rawPrompt: string): StructuredVisualPlan {
  const prompt = rawPrompt.trim();
  const lower = prompt.toLowerCase();

  if (/(motion|gravity|force|projectile|pendulum|wave|light|optic|lens|velocity)/.test(lower)) {
    return {
      format: 'simulation',
      subject: 'Physics',
      title: `Interactive Simulation: ${prompt.slice(0, 40)}`,
      whyChosen: 'Dynamic physical quantities are best understood by adjusting parameters and watching live motion/wave response.',
      steps: [
        { label: 'Identify Variables', detail: 'Separate known inputs (angle, speed, length, R) from target output.' },
        { label: 'Apply Governing Law', detail: 'Select the matching ideal model (Newton, Hooke, Ohm, or wave v = fλ).' },
        { label: 'Inspect Visual Change', detail: 'Vary one input at a time on the whiteboard/lab and compare curves.' },
      ],
    };
  }
  if (/\b(cell|dna|organ|heart|lung|brain|gene|chromosome|ecosystem|photosynthesis)\b/.test(lower)) {
    return {
      format: 'diagram',
      subject: 'Biology',
      title: `Labeled Bio Diagram: ${prompt.slice(0, 40)}`,
      whyChosen: 'Biological structures require spatial labels linking each organelle or organ to its physiological role.',
      steps: [
        { label: 'Locate Key Structure', detail: 'Highlight the target organelle, base pair, or organ system.' },
        { label: 'Trace Function', detail: 'Explain how the structure supports energy, transport, or genetics.' },
        { label: 'Check Understanding', detail: 'Sketch or annotate the diagram on the interactive whiteboard.' },
      ],
    };
  }
  if (/\b(atom|electron|molecule|bond|ph|acid|base|reaction|periodic)\b/.test(lower)) {
    return {
      format: 'model_viewer',
      subject: 'Chemistry',
      title: `Molecular & Atomic Explorer: ${prompt.slice(0, 40)}`,
      whyChosen: 'Spatial shell arrangements, pH scales, and conserved atom counts are clearest as labeled structural visuals.',
      steps: [
        { label: 'Inspect Structure', detail: 'Count shells, valence electrons, or reactant atom totals.' },
        { label: 'Verify Balance', detail: 'Ensure mass/atoms are conserved across both sides.' },
        { label: 'Review Ideal Assumptions', detail: 'Note standard 25°C aqueous educational simulation conditions.' },
      ],
    };
  }
  if (/(graph|parabola|quadratic|slope|linear|equation|geometry|triangle|angle|function)/.test(lower)) {
    return {
      format: 'graph',
      subject: 'Mathematics',
      title: `Coordinate Graph: ${prompt.slice(0, 40)}`,
      whyChosen: 'Algebraic relationships become intuitive when plotted on Cartesian axes with live slope/curvature.',
      steps: [
        { label: 'Plot Key Points', detail: 'Mark intercepts and turning points on the x–y coordinate plane.' },
        { label: 'Vary Coefficients', detail: 'Observe how changing a or b shifts or stretches the curve.' },
        { label: 'Verify Algebraically', detail: 'Substitute plotted coordinates back into the equation.' },
      ],
    };
  }
  if (/(code|algorithm|loop|function|array|python|javascript|circuit|ohm|resistor|led)/.test(lower)) {
    return {
      format: 'flowchart',
      subject: /(circuit|ohm|resistor|led)/.test(lower) ? 'Electronics' : 'Coding',
      title: `Execution Flow: ${prompt.slice(0, 40)}`,
      whyChosen: 'Stepwise logic branches and current paths are clearest as directed node-to-node flowcharts.',
      steps: [
        { label: 'Trace Input', detail: 'Start from initial state, source voltage, or function parameters.' },
        { label: 'Follow Branches', detail: 'Check conditions, loops, or series/parallel splits.' },
        { label: 'Verify Output', detail: 'Confirm resulting value, state change, or current reading.' },
      ],
    };
  }
  if (/(history|year|century|empire|war|treaty|revolution|timeline|independence)/.test(lower)) {
    return {
      format: 'timeline',
      subject: 'History',
      title: `Chronological Timeline: ${prompt.slice(0, 40)}`,
      whyChosen: 'Cause-and-effect across historical periods is clearest on an ordered timeline.',
      steps: [
        { label: 'Anchor Dates', detail: 'Place key years from the source notes in ascending order.' },
        { label: 'Link Causes', detail: 'Connect earlier events to subsequent decisions or treaties.' },
        { label: 'Summarize Impact', detail: 'Note the lasting significance grounded in the source text.' },
      ],
    };
  }

  return {
    format: 'diagram',
    subject: 'General',
    title: `Concept Map: ${prompt.slice(0, 40) || 'Topic Exploration'}`,
    whyChosen: 'A visual concept map organizes definitions, relationships, and examples clearly before diving deeper.',
    steps: [
      { label: 'Core Concept', detail: 'Write the main idea at the center of the whiteboard.' },
      { label: 'Branch Links', detail: 'Add 2–3 supporting definitions or examples from your notes.' },
      { label: 'Self-Check', detail: 'Explain each connection in your own words.' },
    ],
  };
}

export interface WhiteboardPoint {
  x: number;
  y: number;
}

export interface WhiteboardStroke {
  id: string;
  color: string;
  points: WhiteboardPoint[];
}

export function strokeToPolylinePoints(stroke: WhiteboardStroke): string {
  return stroke.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}
