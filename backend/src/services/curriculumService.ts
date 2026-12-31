import {
  ALL_BOARDS,
  ALL_GRADES,
  getSubjectsForGradeAndBoard,
  GRADE_DESCRIPTIONS,
  VERIFIED_CURRICULUM_ENTRIES,
  type CurriculumTopicEntry,
} from '../data/curriculumCatalog';
import { pool } from '../database/pool';

const memoryCompletedTopics = new Map<string, Set<string>>();

function getCompletedSet(ownerKey: string): Set<string> {
  let set = memoryCompletedTopics.get(ownerKey);
  if (!set) {
    set = new Set();
    memoryCompletedTopics.set(ownerKey, set);
  }
  return set;
}

export async function getGradesSummary(ownerKey: string) {
  const completedSet = getCompletedSet(ownerKey);

  return ALL_GRADES.map((grade) => {
    const entries = VERIFIED_CURRICULUM_ENTRIES.filter((e) => e.grade === grade);
    const completedCount = entries.filter((e) => completedSet.has(e.id)).length;
    const progressPercent =
      entries.length > 0 ? Math.round((completedCount / entries.length) * 100) : 0;

    return {
      grade,
      description: GRADE_DESCRIPTIONS[grade] || '',
      verifiedTopicsCount: entries.length,
      completedCount,
      progressPercent,
      verificationStatus: entries.length > 0 ? 'verified' : 'pending_verification',
    };
  });
}

export function getCurriculumSubjects(grade: string, board: string, ownerKey: string) {
  const subjects = getSubjectsForGradeAndBoard(grade, board);
  const completedSet = getCompletedSet(ownerKey);

  return subjects.map((subject) => {
    const entries = VERIFIED_CURRICULUM_ENTRIES.filter(
      (e) =>
        e.grade.toLowerCase() === grade.toLowerCase() &&
        e.board.toLowerCase() === board.toLowerCase() &&
        e.subject.toLowerCase() === subject.toLowerCase()
    );
    const completedCount = entries.filter((e) => completedSet.has(e.id)).length;

    return {
      subject,
      verifiedTopicsCount: entries.length,
      completedCount,
      progressPercent:
        entries.length > 0 ? Math.round((completedCount / entries.length) * 100) : 0,
      verificationStatus: entries.length > 0 ? 'verified' : 'pending_verification',
    };
  });
}

export function getCurriculumChapters(
  grade: string,
  board: string,
  subject: string,
  ownerKey: string
) {
  const completedSet = getCompletedSet(ownerKey);
  const entries = VERIFIED_CURRICULUM_ENTRIES.filter(
    (e) =>
      e.grade.toLowerCase() === grade.toLowerCase() &&
      e.board.toLowerCase() === board.toLowerCase() &&
      e.subject.toLowerCase() === subject.toLowerCase()
  );

  const chapterMap = new Map<string, (CurriculumTopicEntry & { completed: boolean })[]>();
  for (const entry of entries) {
    const list = chapterMap.get(entry.chapter) ?? [];
    list.push({ ...entry, completed: completedSet.has(entry.id) });
    chapterMap.set(entry.chapter, list);
  }

  return {
    grade,
    board,
    subject,
    verificationStatus: entries.length > 0 ? 'verified' : 'pending_verification',
    chapters: Array.from(chapterMap.entries()).map(([chapter, topics]) => ({
      chapter,
      topics,
    })),
  };
}

export function getCurriculumTopicById(topicId: string, ownerKey: string) {
  const entry = VERIFIED_CURRICULUM_ENTRIES.find((e) => e.id === topicId);
  if (!entry) return null;
  const completed = getCompletedSet(ownerKey).has(entry.id);
  return { ...entry, completed };
}

export async function toggleTopicCompletion(ownerKey: string, topicId: string) {
  const entry = VERIFIED_CURRICULUM_ENTRIES.find((e) => e.id === topicId);
  if (!entry) return null;

  const set = getCompletedSet(ownerKey);
  const nextCompleted = !set.has(topicId);
  if (nextCompleted) {
    set.add(topicId);
  } else {
    set.delete(topicId);
  }

  try {
    if (nextCompleted) {
      await pool.query(
        `INSERT INTO curriculum_progress (owner_key, topic_id, completed)
         VALUES ($1, $2, TRUE)
         ON CONFLICT (owner_key, topic_id) DO UPDATE SET completed = TRUE, completed_at = NOW()`,
        [ownerKey, topicId]
      );
    } else {
      await pool.query(
        'DELETE FROM curriculum_progress WHERE owner_key = $1 AND topic_id = $2',
        [ownerKey, topicId]
      );
    }
  } catch {
    // Memory state persists when PostgreSQL tables are not migrated yet
  }

  return { topicId, completed: nextCompleted };
}

export function getBoardsList() {
  return ALL_BOARDS;
}
