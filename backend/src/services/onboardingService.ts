import { pool } from '../database/pool';

export interface OnboardingRecord {
  userId: string;
  educationLevel: string;
  educationBoard: string;
  subjects: string[];
  learningGoals: string[];
  examInterests: string[];
  preferredLanguage: string;
  learningStyles: string[];
  studyReminder: string;
  completed: boolean;
  updatedAt: string;
}

export interface SaveOnboardingInput {
  educationLevel: string;
  educationBoard: string;
  subjects: string[];
  learningGoals: string[];
  examInterests: string[];
  preferredLanguage: string;
  learningStyles: string[];
  studyReminder: string;
}

function mapOnboardingRow(row: Record<string, unknown>): OnboardingRecord {
  return {
    userId: String(row.user_id),
    educationLevel: String(row.education_level),
    educationBoard: String(row.education_board),
    subjects: Array.isArray(row.subjects) ? (row.subjects as string[]) : [],
    learningGoals: Array.isArray(row.learning_goals) ? (row.learning_goals as string[]) : [],
    examInterests: Array.isArray(row.exam_interests) ? (row.exam_interests as string[]) : [],
    preferredLanguage: String(row.preferred_language),
    learningStyles: Array.isArray(row.learning_styles) ? (row.learning_styles as string[]) : [],
    studyReminder: String(row.study_reminder),
    completed: Boolean(row.completed),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

const memoryOnboarding = new Map<string, OnboardingRecord>();

export async function getOnboardingByUserId(userId: string): Promise<OnboardingRecord | null> {
  try {
    const { rows } = await pool.query(
      `SELECT user_id, education_level, education_board, subjects, learning_goals,
              exam_interests, preferred_language, learning_styles, study_reminder,
              completed, updated_at
       FROM student_onboarding
       WHERE user_id = $1`,
      [userId]
    );

    if (!rows[0]) return memoryOnboarding.get(userId) ?? null;
    return mapOnboardingRow(rows[0]);
  } catch {
    return memoryOnboarding.get(userId) ?? null;
  }
}

export async function upsertOnboarding(
  userId: string,
  input: SaveOnboardingInput
): Promise<OnboardingRecord> {
  try {
    const { rows } = await pool.query(
      `INSERT INTO student_onboarding (
         user_id, education_level, education_board, subjects, learning_goals,
         exam_interests, preferred_language, learning_styles, study_reminder, completed
       )
       VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6::jsonb, $7, $8::jsonb, $9, TRUE)
       ON CONFLICT (user_id) DO UPDATE SET
         education_level = EXCLUDED.education_level,
         education_board = EXCLUDED.education_board,
         subjects = EXCLUDED.subjects,
         learning_goals = EXCLUDED.learning_goals,
         exam_interests = EXCLUDED.exam_interests,
         preferred_language = EXCLUDED.preferred_language,
         learning_styles = EXCLUDED.learning_styles,
         study_reminder = EXCLUDED.study_reminder,
         completed = TRUE,
         updated_at = NOW()
       RETURNING user_id, education_level, education_board, subjects, learning_goals,
                 exam_interests, preferred_language, learning_styles, study_reminder,
                 completed, updated_at`,
      [
        userId,
        input.educationLevel.trim(),
        input.educationBoard.trim(),
        JSON.stringify(input.subjects),
        JSON.stringify(input.learningGoals),
        JSON.stringify(input.examInterests),
        input.preferredLanguage.trim(),
        JSON.stringify(input.learningStyles),
        input.studyReminder.trim(),
      ]
    );

    const record = mapOnboardingRow(rows[0]);
    memoryOnboarding.set(userId, record);
    return record;
  } catch {
    const record: OnboardingRecord = {
      userId,
      educationLevel: input.educationLevel.trim(),
      educationBoard: input.educationBoard.trim(),
      subjects: input.subjects,
      learningGoals: input.learningGoals,
      examInterests: input.examInterests,
      preferredLanguage: input.preferredLanguage.trim(),
      learningStyles: input.learningStyles,
      studyReminder: input.studyReminder.trim(),
      completed: true,
      updatedAt: new Date().toISOString(),
    };
    memoryOnboarding.set(userId, record);
    return record;
  }
}
