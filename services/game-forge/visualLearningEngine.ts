export type VisualSubject =
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'mathematics'
  | 'electronics'
  | 'geography'
  | 'history'
  | 'coding';

export type VisualActivityMode =
  | 'explore'
  | 'experiment'
  | 'visual_puzzle'
  | 'challenge'
  | 'battle'
  | 'adventure';

export interface VisualActivitySpec {
  id: string;
  subject: VisualSubject;
  title: string;
  sourceChapter: string;
  matchedTerms: string[];
  mode: VisualActivityMode;
  visualKind: 'trajectory' | 'atom' | 'dna_helix' | 'graph' | 'circuit' | 'map' | 'timeline' | 'logic_flow';
  description: string;
}

const SUBJECT_KEYWORDS: Record<VisualSubject, { keywords: string[]; visualKind: VisualActivitySpec['visualKind']; mode: VisualActivityMode; desc: string }> = {
  physics: {
    keywords: ['force', 'motion', 'velocity', 'gravity', 'acceleration', 'wave', 'light', 'lens', 'pendulum', 'energy'],
    visualKind: 'trajectory',
    mode: 'experiment',
    desc: 'Interactive motion trajectory, velocity & gravity vector visualizer.',
  },
  chemistry: {
    keywords: ['atom', 'electron', 'molecule', 'reaction', 'acid', 'base', 'ph', 'solution', 'molarity', 'periodic'],
    visualKind: 'atom',
    mode: 'explore',
    desc: 'Interactive electron shell explorer & pH indicator visualizer.',
  },
  biology: {
    keywords: ['cell', 'dna', 'organ', 'mitochondria', 'nucleus', 'gene', 'chromosome', 'ecosystem', 'photosynthesis'],
    visualKind: 'dna_helix',
    mode: 'explore',
    desc: 'Rotatable DNA double-helix & cell structure explorer.',
  },
  mathematics: {
    keywords: ['equation', 'graph', 'parabola', 'quadratic', 'geometry', 'triangle', 'angle', 'vector', 'function', 'slope'],
    visualKind: 'graph',
    mode: 'visual_puzzle',
    desc: 'Live coordinate graph plotting y = a·x² + b·x with parameter controls.',
  },
  electronics: {
    keywords: ['circuit', 'voltage', 'current', 'resistor', 'ohm', 'led', 'capacitor', 'diode', 'battery'],
    visualKind: 'circuit',
    mode: 'experiment',
    desc: 'Interactive Ohm Law circuit gauge and current-limiting indicator.',
  },
  geography: {
    keywords: ['continent', 'river', 'mountain', 'climate', 'latitude', 'longitude', 'map', 'ocean', 'terrain', 'equator'],
    visualKind: 'map',
    mode: 'adventure',
    desc: 'Interactive latitude/longitude coordinate explorer & compass grid.',
  },
  history: {
    keywords: ['century', 'empire', 'war', 'treaty', 'revolution', 'dynasty', 'independence', 'timeline', 'year'],
    visualKind: 'timeline',
    mode: 'visual_puzzle',
    desc: 'Chronological timeline extracted from year markers in your notes.',
  },
  coding: {
    keywords: ['algorithm', 'loop', 'function', 'array', 'variable', 'code', 'python', 'javascript', 'html', 'css'],
    visualKind: 'logic_flow',
    mode: 'challenge',
    desc: 'Interactive flowchart visualizing input → condition → loop → output.',
  },
};

export function detectVisualActivities(
  chapters: { id: string; title: string; content: string }[]
): VisualActivitySpec[] {
  const activities: VisualActivitySpec[] = [];

  for (const ch of chapters) {
    const lower = `${ch.title} ${ch.content}`.toLowerCase();
    for (const [subj, cfg] of Object.entries(SUBJECT_KEYWORDS) as [VisualSubject, (typeof SUBJECT_KEYWORDS)[VisualSubject]][]) {
      const matched = cfg.keywords.filter((kw) => new RegExp(`\\b${kw}\\b`, 'i').test(lower));
      if (matched.length > 0) {
        activities.push({
          id: `vis-${ch.id}-${subj}`,
          subject: subj,
          title: `${subj.toUpperCase()}: ${ch.title}`,
          sourceChapter: ch.title,
          matchedTerms: matched.slice(0, 4),
          mode: cfg.mode,
          visualKind: cfg.visualKind,
          description: cfg.desc,
        });
      }
    }
  }

  return activities;
}

export function extractTimelineEvents(text: string): { year: string; label: string }[] {
  const lines = text
    .replace(/\r\n/g, '\n')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  const events: { year: string; label: string }[] = [];
  for (const line of lines) {
    const m = line.match(/\b(1[0-9]{3}|20[0-9]{2})\b/);
    if (m) {
      events.push({
        year: m[1],
        label: line.slice(0, 72) + (line.length > 72 ? '…' : ''),
      });
    }
  }
  return events.sort((a, b) => Number(a.year) - Number(b.year)).slice(0, 6);
}

export function computeProjectilePoints(
  speedMs: number,
  angleDeg: number,
  g = 9.81
): { x: number; y: number }[] {
  const rad = (angleDeg * Math.PI) / 180;
  const vx = speedMs * Math.cos(rad);
  const vy = speedMs * Math.sin(rad);
  const tFlight = (2 * vy) / g;
  return Array.from({ length: 17 }, (_, i) => {
    const t = (i / 16) * tFlight;
    return {
      x: Number((vx * t).toFixed(2)),
      y: Number(Math.max(0, vy * t - 0.5 * g * t * t).toFixed(2)),
    };
  });
}

export function computeQuadraticPoints(a: number, b: number): { x: number; y: number }[] {
  return Array.from({ length: 17 }, (_, i) => {
    const x = -4 + i * 0.5;
    return { x, y: Number((a * x * x + b * x).toFixed(2)) };
  });
}
