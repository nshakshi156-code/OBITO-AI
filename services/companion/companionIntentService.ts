import {
  COMPANION_ACTION_REGISTRY,
  type RegisteredCompanionAction,
} from '@/services/companion/companionActionRegistry';
import type { CompanionLanguage } from '@/types/companion.types';

export type RecognizedIntent =
  | { kind: 'action'; action: RegisteredCompanionAction; spokenReply: string }
  | { kind: 'language'; language: CompanionLanguage; spokenReply: string }
  | { kind: 'prohibited'; reason: string }
  | null;

/**
 * Fast, deterministic multilingual command recognizer (English, Tamil, Tanglish).
 * Handles simple app control locally with zero unnecessary Gemini API calls.
 */
export function recognizeCompanionAction(rawInput: string): RecognizedIntent {
  const text = rawInput.trim().toLowerCase();
  if (!text) return null;

  // Level 4 — strictly prohibited security guard
  if (/owner|command.?centre|\/api\/owner|api.?key|secret|password|shell|exec\(|rm -rf|drop table/.test(text)) {
    return {
      kind: 'prohibited',
      reason: 'That request is blocked for security and student privacy protection.',
    };
  }

  // Language switching
  if (/switch to tamil|speak tamil|tamil[- ]?la pesu|தமிழில் பேசு/.test(text)) {
    return { kind: 'language', language: 'Tamil', spokenReply: 'சரி! இனிமேல் தமிழில் பேசுறேன்.' };
  }
  if (/switch to tanglish|tanglish[- ]?la pesu/.test(text)) {
    return { kind: 'language', language: 'Tanglish', spokenReply: 'Okay! Ini Tanglish-la pesalam.' };
  }
  if (/switch to english|speak english|english[- ]?la pesu/.test(text)) {
    return { kind: 'language', language: 'English', spokenReply: 'Sure! Switching to English.' };
  }

  // Stop speaking
  if (/^(stop talking|stop speaking|be quiet|silence|stop voice|pesadha|நிறுத்து)$/.test(text)) {
    return {
      kind: 'action',
      action: COMPANION_ACTION_REGISTRY.STOP_SPEAKING,
      spokenReply: 'Okay, paused.',
    };
  }

  // Destructive Level 3 — always requires confirmation
  if (/clear (chat|conversation|history)|delete (chat|messages)/.test(text)) {
    return {
      kind: 'action',
      action: COMPANION_ACTION_REGISTRY.CLEAR_CONVERSATION,
      spokenReply: 'Please confirm if you want to clear the conversation.',
    };
  }

  // Navigation rules (English + Tamil + Tanglish)
  const navRules: Array<{ pattern: RegExp; actionId: string; reply: string }> = [
    { pattern: /(open|go to|show|start).*(physics|chemistry|biology|math|electronics|robotics|coding|virtual)?\s*lab|lab\s*open\s*pannu|training ground/, actionId: 'OPEN_TRAINING_GROUND', reply: 'Opening Kamui Dimension Virtual Laboratories.' },
    { pattern: /(open|go to|show).*(focus guard|focus mode|distraction)|focus.*start\s*pannu/, actionId: 'OPEN_FOCUS_GUARD', reply: 'Opening Shinobi Focus Guard.' },
    { pattern: /(open|go to|show).*(game forge|learning game)/, actionId: 'OPEN_GAME_FORGE', reply: 'Opening Shinobi Game Forge.' },
    { pattern: /(open|go to|show).*(forge mode|app forge|code forge)/, actionId: 'OPEN_FORGE_MODE', reply: 'Opening Forge Mode.' },
    { pattern: /(open|go to|show).*(whiteboard|visual classroom|visual mode)/, actionId: 'OPEN_WHITEBOARD', reply: 'Opening Sharingan AI Visual Classroom.' },
    { pattern: /(open|go to|show).*(sharingan)/, actionId: 'OPEN_SHARINGAN_AI', reply: 'Opening Sharingan AI.' },
    { pattern: /(open|go to|show).*(quiz|tsukuyomi)|டெஸ்ட் வை|test vai/, actionId: 'OPEN_QUIZ', reply: 'Opening Infinite Tsukuyomi Quiz Arena.' },
    { pattern: /(open|go to|show).*(exam hall|hokage exam|mock exam)/, actionId: 'OPEN_EXAM_HALL', reply: 'Opening Hokage Exam Hall.' },
    { pattern: /(open|go to|show).*(planner|missions|timetable|daily task)/, actionId: 'OPEN_STUDY_PLANNER', reply: 'Opening Shinobi Missions and Study Planner.' },
    { pattern: /(open|go to|show).*(notes|scrolls)/, actionId: 'OPEN_NOTES', reply: 'Opening Scrolls of Knowledge.' },
    { pattern: /(open|go to|show).*(library|pdf|book)/, actionId: 'OPEN_LIBRARY', reply: 'Opening Kamui Library.' },
    { pattern: /(open|go to|show).*(progress|analytics|rinnegan|weekly score)/, actionId: 'OPEN_PROGRESS', reply: 'Opening Rinnegan Analytics.' },
    { pattern: /(open|go to|show).*(rank|achievements|power evolution)/, actionId: 'OPEN_RANKS', reply: 'Opening Rank System.' },
    { pattern: /(open|go to|show).*(leaderboard)/, actionId: 'OPEN_LEADERBOARDS', reply: 'Opening Leaderboards.' },
    { pattern: /(open|go to|show).*(community|akatsuki|study group)/, actionId: 'OPEN_COMMUNITY', reply: 'Opening Akatsuki Community.' },
    { pattern: /(open|go to|show).*(curriculum|my learning|subjects)/, actionId: 'OPEN_CURRICULUM', reply: 'Opening My Learning.' },
    { pattern: /(open|go to|show).*(quest)/, actionId: 'OPEN_QUEST', reply: 'Opening Shinobi Quest.' },
    { pattern: /(open|go to|show).*(arcade)/, actionId: 'OPEN_ARCADE', reply: 'Opening Shinobi Arcade.' },
    { pattern: /(open|go to|show).*(profile)/, actionId: 'OPEN_PROFILE', reply: 'Opening your Student Profile.' },
    { pattern: /(open|go to|show).*(settings)/, actionId: 'OPEN_SETTINGS', reply: 'Opening Settings.' },
    { pattern: /(go back to home|open home|open dashboard|academy lobby)/, actionId: 'OPEN_HOME', reply: 'Opening Academy Lobby.' },
  ];

  for (const rule of navRules) {
    if (rule.pattern.test(text)) {
      const action = COMPANION_ACTION_REGISTRY[rule.actionId];
      if (action) {
        return { kind: 'action', action, spokenReply: rule.reply };
      }
    }
  }

  return null;
}
