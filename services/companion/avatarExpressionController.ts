import type { CompanionActivityState } from '@/types/companion.types';

export type AvatarExpression =
  | 'neutral'
  | 'happy'
  | 'friendly'
  | 'serious'
  | 'thinking'
  | 'curious'
  | 'encouraging'
  | 'proud'
  | 'surprised'
  | 'calm'
  | 'concerned'
  | 'focused'
  | 'celebrating'
  | 'listening'
  | 'explaining';

export type AvatarGesture =
  | 'idle'
  | 'small_nod'
  | 'approval_nod'
  | 'gentle_tilt'
  | 'listening_lean'
  | 'thinking_pose'
  | 'explaining_pulse'
  | 'celebrate';

export interface ExpressionVisualSpec {
  expression: AvatarExpression;
  label: string;
  accentColor: string;
  browTiltDeg: number;
  eyeScaleY: number;
  eyeGlowOpacity: number;
  gazeOffsetX: number;
  gazeOffsetY: number;
}

export const EXPRESSION_SPECS: Record<AvatarExpression, ExpressionVisualSpec> = {
  neutral: { expression: 'neutral', label: 'CALM', accentColor: '#E11D36', browTiltDeg: 0, eyeScaleY: 1, eyeGlowOpacity: 0.72, gazeOffsetX: 0, gazeOffsetY: 0 },
  happy: { expression: 'happy', label: 'HAPPY', accentColor: '#22C55E', browTiltDeg: -5, eyeScaleY: 0.86, eyeGlowOpacity: 0.92, gazeOffsetX: 0, gazeOffsetY: -1 },
  friendly: { expression: 'friendly', label: 'FRIENDLY', accentColor: '#FF304F', browTiltDeg: -3, eyeScaleY: 0.94, eyeGlowOpacity: 0.86, gazeOffsetX: 0, gazeOffsetY: 0 },
  serious: { expression: 'serious', label: 'SERIOUS', accentColor: '#E11D36', browTiltDeg: 8, eyeScaleY: 0.82, eyeGlowOpacity: 0.88, gazeOffsetX: 0, gazeOffsetY: 1 },
  thinking: { expression: 'thinking', label: 'THINKING', accentColor: '#8B5CF6', browTiltDeg: 5, eyeScaleY: 0.88, eyeGlowOpacity: 0.85, gazeOffsetX: 4, gazeOffsetY: -3 },
  curious: { expression: 'curious', label: 'CURIOUS', accentColor: '#A855F7', browTiltDeg: -6, eyeScaleY: 1.08, eyeGlowOpacity: 0.9, gazeOffsetX: 2, gazeOffsetY: -1 },
  encouraging: { expression: 'encouraging', label: 'ENCOURAGING', accentColor: '#22C55E', browTiltDeg: -4, eyeScaleY: 0.96, eyeGlowOpacity: 0.92, gazeOffsetX: 0, gazeOffsetY: 0 },
  proud: { expression: 'proud', label: 'PROUD', accentColor: '#F59E0B', browTiltDeg: -5, eyeScaleY: 0.9, eyeGlowOpacity: 1, gazeOffsetX: 0, gazeOffsetY: -1 },
  surprised: { expression: 'surprised', label: 'SURPRISED', accentColor: '#FF682D', browTiltDeg: -8, eyeScaleY: 1.15, eyeGlowOpacity: 1, gazeOffsetX: 0, gazeOffsetY: -1 },
  calm: { expression: 'calm', label: 'CALM', accentColor: '#60A5FA', browTiltDeg: -2, eyeScaleY: 0.9, eyeGlowOpacity: 0.68, gazeOffsetX: 0, gazeOffsetY: 1 },
  concerned: { expression: 'concerned', label: 'SUPPORTIVE', accentColor: '#F59E0B', browTiltDeg: -6, eyeScaleY: 0.92, eyeGlowOpacity: 0.72, gazeOffsetX: -2, gazeOffsetY: 1 },
  focused: { expression: 'focused', label: 'FOCUSED', accentColor: '#FF304F', browTiltDeg: 6, eyeScaleY: 0.86, eyeGlowOpacity: 0.94, gazeOffsetX: 0, gazeOffsetY: 0 },
  celebrating: { expression: 'celebrating', label: 'CELEBRATING', accentColor: '#22C55E', browTiltDeg: -6, eyeScaleY: 0.92, eyeGlowOpacity: 1, gazeOffsetX: 0, gazeOffsetY: -1 },
  listening: { expression: 'listening', label: 'LISTENING', accentColor: '#FF304F', browTiltDeg: -2, eyeScaleY: 1.04, eyeGlowOpacity: 0.95, gazeOffsetX: 0, gazeOffsetY: 0 },
  explaining: { expression: 'explaining', label: 'EXPLAINING', accentColor: '#E11D36', browTiltDeg: 2, eyeScaleY: 0.98, eyeGlowOpacity: 0.92, gazeOffsetX: 1, gazeOffsetY: 0 },
};

/**
 * Strictly schema-validated deterministic mapper from runtime state + AI text
 * to approved expression & gesture. Never executes arbitrary AI commands.
 */
export function resolveExpressionForContext(
  state: CompanionActivityState,
  lastReplyText?: string
): { expression: AvatarExpression; gesture: AvatarGesture } {
  if (state === 'LISTENING' || state === 'REQUESTING_PERMISSION') {
    return { expression: 'listening', gesture: 'listening_lean' };
  }
  if (state === 'THINKING' || state === 'GENERATING' || state === 'TRANSCRIBING') {
    return { expression: 'thinking', gesture: 'thinking_pose' };
  }
  if (state === 'ERROR') {
    return { expression: 'concerned', gesture: 'gentle_tilt' };
  }
  if (state === 'OFFLINE' || state === 'PAUSED') {
    return { expression: 'calm', gesture: 'idle' };
  }
  if (state === 'SPEAKING') {
    return { expression: 'explaining', gesture: 'explaining_pulse' };
  }

  if (lastReplyText) {
    const lower = lastReplyText.toLowerCase();
    if (/excellent|great job|well done|proud|awesome|correct|perfect/.test(lower)) {
      return { expression: 'proud', gesture: 'approval_nod' };
    }
    if (/congrat|celebrat|amazing|superb/.test(lower)) {
      return { expression: 'celebrating', gesture: 'celebrate' };
    }
    if (/don't worry|no worries|let's try again|mistake|common error/.test(lower)) {
      return { expression: 'encouraging', gesture: 'small_nod' };
    }
    if (/\?/.test(lower)) {
      return { expression: 'curious', gesture: 'gentle_tilt' };
    }
    if (/step 1|formula|because|therefore|equation/.test(lower)) {
      return { expression: 'focused', gesture: 'small_nod' };
    }
  }

  return { expression: 'friendly', gesture: 'idle' };
}
