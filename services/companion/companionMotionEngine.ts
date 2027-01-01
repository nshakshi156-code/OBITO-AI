/**
 * OBITO LIVE — Phase 10: Centralized Companion Motion Engine
 * Asset-independent movement, bone mapping, 25-gesture library,
 * teaching gesture intelligence, classroom presets, and camera director.
 */

export type ClassroomEnvironmentId =
  | 'shinobi_classroom'
  | 'holographic_classroom'
  | 'minimal_study_room';

export type EducationalCameraMode =
  | 'CONVERSATION'
  | 'EXPLANATION'
  | 'WHITEBOARD'
  | 'OBJECT_DEMO'
  | 'CLASSROOM'
  | 'QUESTION_MODE'
  | 'CLOSE_UP';

export type TeachingGestureId =
  | 'greeting_wave'
  | 'open_palm_explain'
  | 'point_left'
  | 'point_right'
  | 'point_up'
  | 'point_down'
  | 'point_board'
  | 'present_object'
  | 'count_1'
  | 'count_2'
  | 'count_3'
  | 'count_4'
  | 'count_5'
  | 'thinking'
  | 'encourage'
  | 'approval_nod'
  | 'celebrate'
  | 'welcome'
  | 'invite_response'
  | 'present_two_choices'
  | 'explain_math'
  | 'show_size'
  | 'indicate_dir'
  | 'demo_rotation'
  | 'neutral';

export const CANONICAL_BONE_MAP = {
  ROOT: ['ROOT', 'Armature', 'Hips_Root'],
  PELVIS: ['PELVIS', 'Hips', 'mixamorig:Hips'],
  SPINE: ['SPINE_01', 'Spine', 'mixamorig:Spine'],
  CHEST: ['CHEST', 'SPINE_02', 'Spine1', 'mixamorig:Spine1'],
  NECK: ['NECK', 'Neck', 'mixamorig:Neck'],
  HEAD: ['HEAD', 'Head', 'mixamorig:Head'],
  EYE_LEFT: ['EYE_L', 'LeftEye', 'mixamorig:LeftEye'],
  EYE_RIGHT: ['EYE_R', 'RightEye', 'mixamorig:RightEye'],
  JAW: ['JAW', 'Jaw'],
  UPPER_ARM_LEFT: ['UPPER_ARM_L', 'LeftArm', 'mixamorig:LeftArm'],
  LOWER_ARM_LEFT: ['FOREARM_L', 'LeftForeArm', 'mixamorig:LeftForeArm'],
  HAND_LEFT: ['HAND_L', 'LeftHand', 'mixamorig:LeftHand'],
  UPPER_ARM_RIGHT: ['UPPER_ARM_R', 'RightArm', 'mixamorig:RightArm'],
  LOWER_ARM_RIGHT: ['FOREARM_R', 'RightForeArm', 'mixamorig:RightForeArm'],
  HAND_RIGHT: ['HAND_R', 'RightHand', 'mixamorig:RightHand'],
} as const;

export interface GestureSpec {
  id: TeachingGestureId;
  label: string;
  camera: EducationalCameraMode;
  requiresHands: boolean;
}

export const TEACHING_GESTURE_LIBRARY: Record<TeachingGestureId, GestureSpec> = {
  greeting_wave: { id: 'greeting_wave', label: 'Greeting Wave', camera: 'CONVERSATION', requiresHands: true },
  open_palm_explain: { id: 'open_palm_explain', label: 'Open Palm Explain', camera: 'EXPLANATION', requiresHands: true },
  point_left: { id: 'point_left', label: 'Point Left', camera: 'WHITEBOARD', requiresHands: true },
  point_right: { id: 'point_right', label: 'Point Right', camera: 'WHITEBOARD', requiresHands: true },
  point_up: { id: 'point_up', label: 'Point Up', camera: 'EXPLANATION', requiresHands: true },
  point_down: { id: 'point_down', label: 'Point Down', camera: 'OBJECT_DEMO', requiresHands: true },
  point_board: { id: 'point_board', label: 'Point to Board', camera: 'WHITEBOARD', requiresHands: true },
  present_object: { id: 'present_object', label: 'Present Object', camera: 'OBJECT_DEMO', requiresHands: true },
  count_1: { id: 'count_1', label: 'Count One', camera: 'EXPLANATION', requiresHands: true },
  count_2: { id: 'count_2', label: 'Count Two', camera: 'EXPLANATION', requiresHands: true },
  count_3: { id: 'count_3', label: 'Count Three', camera: 'EXPLANATION', requiresHands: true },
  count_4: { id: 'count_4', label: 'Count Four', camera: 'EXPLANATION', requiresHands: true },
  count_5: { id: 'count_5', label: 'Count Five', camera: 'EXPLANATION', requiresHands: true },
  thinking: { id: 'thinking', label: 'Thinking', camera: 'CONVERSATION', requiresHands: false },
  encourage: { id: 'encourage', label: 'Encourage', camera: 'CONVERSATION', requiresHands: false },
  approval_nod: { id: 'approval_nod', label: 'Approval Nod', camera: 'CONVERSATION', requiresHands: false },
  celebrate: { id: 'celebrate', label: 'Celebrate', camera: 'EXPLANATION', requiresHands: true },
  welcome: { id: 'welcome', label: 'Welcome', camera: 'CLASSROOM', requiresHands: true },
  invite_response: { id: 'invite_response', label: 'Invite Answer', camera: 'QUESTION_MODE', requiresHands: false },
  present_two_choices: { id: 'present_two_choices', label: 'Compare Two', camera: 'EXPLANATION', requiresHands: true },
  explain_math: { id: 'explain_math', label: 'Explain Equation', camera: 'WHITEBOARD', requiresHands: true },
  show_size: { id: 'show_size', label: 'Show Scale', camera: 'OBJECT_DEMO', requiresHands: true },
  indicate_dir: { id: 'indicate_dir', label: 'Show Direction', camera: 'EXPLANATION', requiresHands: true },
  demo_rotation: { id: 'demo_rotation', label: 'Demonstrate Rotation', camera: 'OBJECT_DEMO', requiresHands: true },
  neutral: { id: 'neutral', label: 'Neutral Posture', camera: 'CONVERSATION', requiresHands: false },
};

export const CLASSROOM_ENVIRONMENTS: Record<
  ClassroomEnvironmentId,
  { id: ClassroomEnvironmentId; label: string; bg: string; accent: string }
> = {
  shinobi_classroom: {
    id: 'shinobi_classroom',
    label: 'Shinobi Classroom',
    bg: '#10090C',
    accent: '#EC153B',
  },
  holographic_classroom: {
    id: 'holographic_classroom',
    label: 'Holographic Space',
    bg: '#080712',
    accent: '#8B5CF6',
  },
  minimal_study_room: {
    id: 'minimal_study_room',
    label: 'Minimal Study Room',
    bg: '#0B0C12',
    accent: '#60A5FA',
  },
};

/**
 * Maps available skeleton bones from any standard rig (Blender/Mixamo).
 * Never crashes when optional bones are missing.
 */
export function mapRigBones(availableBoneNames: string[]): Record<string, string | null> {
  const set = new Set(availableBoneNames);
  const mapped: Record<string, string | null> = {};
  for (const [canonical, candidates] of Object.entries(CANONICAL_BONE_MAP)) {
    mapped[canonical] = candidates.find((c) => set.has(c)) ?? null;
  }
  return mapped;
}

/**
 * Deterministic teaching gesture selector driven strictly by educational content.
 */
export function selectTeachingGesture(speechText?: string): GestureSpec {
  if (!speechText) return TEACHING_GESTURE_LIBRARY.neutral;
  const t = speechText.toLowerCase();

  if (/\b(hello|hi|welcome|வணக்கம்)\b/.test(t)) return TEACHING_GESTURE_LIBRARY.greeting_wave;
  if (/\b(three|3)\s+(laws|types|steps|parts)\b/.test(t)) return TEACHING_GESTURE_LIBRARY.count_3;
  if (/\b(two|2)\s+(laws|types|steps|parts|choices)\b/.test(t)) return TEACHING_GESTURE_LIBRARY.count_2;
  if (/\bon the left\b/.test(t)) return TEACHING_GESTURE_LIBRARY.point_left;
  if (/\bon the right\b/.test(t)) return TEACHING_GESTURE_LIBRARY.point_right;
  if (/\b(equation|formula|pythagor|graph|theorem)\b/.test(t)) return TEACHING_GESTURE_LIBRARY.explain_math;
  if (/\b(solar system|planet|cube|cuboid|sphere|cell|heart|model)\b/.test(t)) return TEACHING_GESTURE_LIBRARY.present_object;
  if (/\b(excellent|great job|correct|well done|proud)\b/.test(t)) return TEACHING_GESTURE_LIBRARY.approval_nod;
  if (/\b(congrat|amazing|celebrat)\b/.test(t)) return TEACHING_GESTURE_LIBRARY.celebrate;
  if (/\b(think|let'?s check|consider)\b/.test(t)) return TEACHING_GESTURE_LIBRARY.thinking;
  if (/\b(try again|don'?t worry|you can)\b/.test(t)) return TEACHING_GESTURE_LIBRARY.encourage;
  if (/\?/.test(t)) return TEACHING_GESTURE_LIBRARY.invite_response;
  if (/\b(first|step 1|explain|because)\b/.test(t)) return TEACHING_GESTURE_LIBRARY.open_palm_explain;

  return TEACHING_GESTURE_LIBRARY.neutral;
}
