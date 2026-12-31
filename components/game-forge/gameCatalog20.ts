export type GameFormatStatus = 'LIVE_PLAYABLE' | 'IN_MODULE' | 'ROADMAP';

export interface LearningGameFormat {
  number: number;
  id: string;
  name: string;
  subtitle: string;
  status: GameFormatStatus;
  where: string;
}

/**
 * Honest capability catalog of all 20 Phase 6 educational game types.
 * Never marks a roadmap template as live playable.
 */
export const TWENTY_GAME_FORMATS: LearningGameFormat[] = [
  { number: 1, id: 'quick-strike', name: 'Quick Strike', subtitle: 'Multiple-choice with instant explanation', status: 'LIVE_PLAYABLE', where: 'Game Forge Arena' },
  { number: 2, id: 'true-false', name: 'True or False', subtitle: 'Statement verification & rationale', status: 'LIVE_PLAYABLE', where: 'Game Forge Arena' },
  { number: 3, id: 'missing-scroll', name: 'Missing Scroll', subtitle: 'Fill-in-the-blank terminology check', status: 'LIVE_PLAYABLE', where: 'Game Forge Arena' },
  { number: 4, id: 'memory-match', name: 'Memory Match', subtitle: 'Match terms, formulas & definitions', status: 'LIVE_PLAYABLE', where: 'Game Forge Arena' },
  { number: 5, id: 'word-forge', name: 'Word Forge', subtitle: 'Reconstruct key vocabulary terms', status: 'ROADMAP', where: 'Planned template' },
  { number: 6, id: 'sequence-master', name: 'Sequence Master', subtitle: 'Arrange steps in correct order', status: 'LIVE_PLAYABLE', where: 'Game Forge Arena' },
  { number: 7, id: 'flashcard-arena', name: 'Flashcard Arena', subtitle: 'Flip, reveal & self-grade recall', status: 'LIVE_PLAYABLE', where: 'Game Forge Arena' },
  { number: 8, id: 'image-id', name: 'Image Identification', subtitle: 'Identify scientific diagrams & parts', status: 'IN_MODULE', where: 'Biology & Lab Visuals' },
  { number: 9, id: 'formula-builder', name: 'Formula Builder', subtitle: 'Construct & test valid formulas', status: 'LIVE_PLAYABLE', where: 'Game Forge Arena' },
  { number: 10, id: 'numerical-challenge', name: 'Numerical Challenge', subtitle: 'Solve numeric problems with steps', status: 'IN_MODULE', where: 'Physics & Math Labs' },
  { number: 11, id: 'speed-master', name: 'Speed Master', subtitle: 'Optional timed practice rounds', status: 'IN_MODULE', where: 'Infinite Tsukuyomi' },
  { number: 12, id: 'concept-connection', name: 'Concept Connection', subtitle: 'Link related ideas & cause-effect', status: 'LIVE_PLAYABLE', where: 'Match the Following' },
  { number: 13, id: 'error-detective', name: 'Error Detective', subtitle: 'Spot mistakes in sample solutions', status: 'ROADMAP', where: 'Planned template' },
  { number: 14, id: 'diagram-master', name: 'Diagram Master', subtitle: 'Label diagrams interactively', status: 'IN_MODULE', where: 'Sharingan Visual Mode' },
  { number: 15, id: 'coding-challenge', name: 'Coding Challenge', subtitle: 'Predict output & fix bugs in sandbox', status: 'IN_MODULE', where: 'Coding Lab' },
  { number: 16, id: 'lab-challenge', name: 'Laboratory Challenge', subtitle: 'Interpret real simulation readings', status: 'IN_MODULE', where: 'Training Ground Labs' },
  { number: 17, id: 'logical-reasoning', name: 'Logical Reasoning', subtitle: 'Sequences, patterns & deductions', status: 'IN_MODULE', where: 'Shinobi Arcade' },
  { number: 18, id: 'revival-mode', name: 'Revival Mode', subtitle: 'Revisit & master missed questions', status: 'LIVE_PLAYABLE', where: 'Personalization Panel' },
  { number: 19, id: 'boss-battle', name: 'Boss Battle', subtitle: 'End-of-chapter mixed assessment', status: 'LIVE_PLAYABLE', where: 'Shinobi World Map' },
  { number: 20, id: 'infinite-practice', name: 'Infinite Practice', subtitle: 'Adaptive practice from saved docs', status: 'IN_MODULE', where: 'Personalization Panel' },
];
