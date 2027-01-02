import crypto from 'crypto';
import { getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

import { getOrCreateCommunityProfile } from './akatsukiService';
import { AiProviderError, generateAiResponse } from './aiProviderService';
import { getFirebaseAdminStatus } from './firebaseAdminService';
import { awardProgressionEvent } from './rankEngineService';

// ---------------------------------------------------------------------------
// Types & Constants
// ---------------------------------------------------------------------------

export const INNOVATION_CATEGORIES = [
  'artificial_intelligence',
  'app_development',
  'web_development',
  'python_programming',
  'robotics',
  'electronics',
  'iot',
  'science_experiments',
  'engineering',
  'mathematics',
  'research',
  'creative_innovations',
  'environmental_solutions',
] as const;

export type InnovationCategory = (typeof INNOVATION_CATEGORIES)[number];

export const INNOVATION_CATEGORY_LABELS: Record<InnovationCategory, string> = {
  artificial_intelligence: 'Artificial Intelligence',
  app_development: 'App Development',
  web_development: 'Web Development',
  python_programming: 'Python Programming',
  robotics: 'Robotics',
  electronics: 'Electronics',
  iot: 'Internet of Things',
  science_experiments: 'Science Experiments',
  engineering: 'Engineering',
  mathematics: 'Mathematics',
  research: 'Research',
  creative_innovations: 'Creative Innovations',
  environmental_solutions: 'Environmental Solutions',
};

export type InnovationProjectStatus = 'draft' | 'published' | 'completed';
export type InnovationMemberRole = 'owner' | 'lead' | 'developer' | 'researcher' | 'designer' | 'member';
export type InnovationSourceModule =
  | 'manual'
  | 'forge_mode'
  | 'coding_lab'
  | 'robotics_lab'
  | 'sharingan_ai'
  | 'mosabi'
  | 'shinobi_missions'
  | 'kamui_library';

export type InnovationModerationStatus = 'approved' | 'flagged' | 'removed';

export type InnovationMentorMode =
  | 'generate_ideas'
  | 'evaluate_feasibility'
  | 'suggest_technologies'
  | 'recommend_materials'
  | 'development_roadmap'
  | 'explain_steps'
  | 'debug_assist'
  | 'suggest_improvements'
  | 'presentation_outline'
  | 'prepare_documentation'
  | 'viva_questions';

export type InnovationSkillLevel = 'beginner' | 'intermediate' | 'advanced';

export const IN_APP_CERTIFICATE_DISCLAIMER =
  'In-app OBITO AI achievement only — not an official academic, institutional, or professional qualification.';

export const AI_MENTOR_NOTICE =
  'AI-generated suggestion via Gemini. Verify technical accuracy, safety, and originality before implementing or submitting.';

export interface InnovationProject {
  id: string;
  authorKey: string;
  authorAlias: string;
  title: string;
  description: string;
  problemStatement: string;
  proposedSolution: string;
  category: InnovationCategory;
  technologies: string[];
  requiredMaterials: string[];
  sourceCode: string;
  sourceLanguage: string;
  images: string[];
  demoVideoUrl: string;
  documentation: string;
  learningObjectives: string;
  progressPercent: number;
  status: InnovationProjectStatus;
  isTeam: boolean;
  sourceModule: InnovationSourceModule;
  sourceRefId: string;
  copyrightAcknowledged: boolean;
  featured: boolean;
  appreciations: number;
  appreciatedBy: string[];
  savedCount: number;
  feedbackCount: number;
  version: number;
  moderationStatus: InnovationModerationStatus;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
}

export interface InnovationMember {
  id: string;
  projectId: string;
  ownerKey: string;
  alias: string;
  role: InnovationMemberRole;
  status: 'pending' | 'active' | 'declined';
  contributions: number;
  joinedAt: string;
}

export interface InnovationInvitation {
  id: string;
  projectId: string;
  projectTitle: string;
  inviterKey: string;
  inviterAlias: string;
  inviteeKey: string;
  inviteeAlias: string;
  role: Exclude<InnovationMemberRole, 'owner'>;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
  respondedAt?: string;
}

export interface InnovationTask {
  id: string;
  projectId: string;
  title: string;
  description: string;
  assigneeKey: string;
  assigneeAlias: string;
  status: 'todo' | 'in_progress' | 'done';
  priority: 'low' | 'medium' | 'high';
  dueDate: string;
  createdByKey: string;
  createdAt: string;
  updatedAt: string;
}

export interface InnovationMilestone {
  id: string;
  projectId: string;
  title: string;
  description: string;
  targetDate: string;
  completed: boolean;
  completedAt?: string;
  createdAt: string;
}

export interface InnovationVersion {
  id: string;
  projectId: string;
  version: number;
  summary: string;
  authorAlias: string;
  snapshotTitle: string;
  snapshotStatus: InnovationProjectStatus;
  snapshotProgress: number;
  createdAt: string;
}

export interface InnovationFeedback {
  id: string;
  projectId: string;
  authorKey: string;
  authorAlias: string;
  kind: 'feedback' | 'discussion' | 'question';
  content: string;
  parentId?: string;
  moderationStatus: InnovationModerationStatus;
  appreciations: number;
  appreciatedBy: string[];
  createdAt: string;
}

export interface InnovationChallenge {
  id: string;
  type: 'daily_coding' | 'weekly_innovation' | 'robotics_design' | 'science_model' | 'ai_innovation' | 'environmental';
  title: string;
  description: string;
  category: InnovationCategory;
  difficulty: InnovationSkillLevel;
  deadline: string;
  xpReward: number;
  scoringCriteria: { label: string; maxPoints: number }[];
  submissionCount: number;
  createdAt: string;
}

export interface InnovationSubmission {
  id: string;
  challengeId: string;
  projectId: string;
  projectTitle: string;
  ownerKey: string;
  alias: string;
  summary: string;
  demoUrl: string;
  scoreBreakdown: Record<string, number>;
  totalScore: number;
  maxScore: number;
  status: 'submitted' | 'reviewed';
  createdAt: string;
}

export interface InnovationAchievement {
  id: string;
  ownerKey: string;
  alias: string;
  badgeId: string;
  title: string;
  description: string;
  kind: 'badge' | 'certificate';
  projectId?: string;
  disclaimer: string;
  issuedAt: string;
}

export interface InnovationReport {
  id: string;
  reporterKey: string;
  targetType: 'project' | 'feedback' | 'member';
  targetId: string;
  reason: string;
  status: 'pending' | 'dismissed' | 'removed';
  moderatorNote: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface InnovationUploadRecord {
  id: string;
  projectId: string;
  ownerKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageUrl: string;
  sha256: string;
  validated: true;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Error class with explicit HTTP status code
// ---------------------------------------------------------------------------

export class InnovationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

// ---------------------------------------------------------------------------
// Security & Safety Validators
// ---------------------------------------------------------------------------

const BLOCKED_TERMS = ['hate', 'harass', 'spamlink', 'scam', 'cheat-leak', 'malware', 'phishing', 'ransomware'];
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_RE = /(\+?\d[\d\s-]{7,}\d)/;

const SECRET_PATTERNS: { name: string; regex: RegExp }[] = [
  { name: 'Google/Firebase API key', regex: /AIza[0-9A-Za-z\-_]{20,}/ },
  { name: 'OpenAI/xAI/generic sk key', regex: /\bsk-[A-Za-z0-9\-_]{16,}/ },
  { name: 'AWS Access Key', regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'GitHub Token', regex: /\bgh[pousr]_[A-Za-z0-9]{20,}/ },
  { name: 'Private Key PEM Block', regex: /-----BEGIN (RSA |EC |DSA |OPENSSH |)PRIVATE KEY-----/ },
  { name: 'Hardcoded password assignment', regex: /\b(?:password|passwd|api_key|apikey|secret_key|client_secret)\s*[:=]\s*["'][^"']{6,}["']/i },
];

const BLOCKED_FILE_EXTS = ['.exe', '.bat', '.cmd', '.sh', '.ps1', '.dll', '.apk', '.aab', '.msi', '.php', '.vbs', '.jar'];
const ALLOWED_UPLOAD_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'text/markdown',
  'application/pdf',
  'application/json',
]);
const MAX_INLINE_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

export function checkTextSafety(text: string, fieldLabel = 'Content'): void {
  if (!text) return;
  const lower = text.toLowerCase();
  for (const term of BLOCKED_TERMS) {
    if (lower.includes(term)) {
      throw new InnovationError(`${fieldLabel} blocked by safety moderation (disallowed term detected).`, 400);
    }
  }
  if (EMAIL_RE.test(text) || PHONE_RE.test(text)) {
    throw new InnovationError(`Privacy protection: do not include email addresses or phone numbers in ${fieldLabel}.`, 400);
  }
}

export function checkSourceCodeSecrets(code: string): void {
  if (!code) return;
  for (const { name, regex } of SECRET_PATTERNS) {
    if (regex.test(code)) {
      throw new InnovationError(
        `Security block: detected a potential secret (${name}) in source code. Remove credentials before saving or publishing.`,
        400
      );
    }
  }
}

export function validateSafeUrl(url: string, label: string, allowImageDataUrl = false): string {
  const trimmed = (url ?? '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('https://')) {
    return trimmed;
  }
  if (
    allowImageDataUrl &&
    (trimmed.startsWith('data:image/png;base64,') ||
      trimmed.startsWith('data:image/jpeg;base64,') ||
      trimmed.startsWith('data:image/webp;base64,'))
  ) {
    if (trimmed.length > MAX_INLINE_UPLOAD_BYTES * 1.4) {
      throw new InnovationError(`${label} exceeds the 2 MB inline image limit.`, 400);
    }
    return trimmed;
  }
  throw new InnovationError(`${label} must use HTTPS${allowImageDataUrl ? ' or PNG/JPEG/WebP image data' : ''}.`, 400);
}

export function validateUploadMetadata(fileName: string, mimeType: string, sizeBytes: number, storageUrl?: string): void {
  const cleanName = (fileName ?? '').trim().toLowerCase();
  if (!cleanName) throw new InnovationError('File name is required.', 400);
  for (const ext of BLOCKED_FILE_EXTS) {
    if (cleanName.endsWith(ext)) {
      throw new InnovationError(`Executable or disallowed file type (${ext}) is rejected for student safety.`, 400);
    }
  }
  if (!ALLOWED_UPLOAD_MIMES.has((mimeType ?? '').toLowerCase())) {
    throw new InnovationError(`Unsupported file MIME type: ${mimeType}. Allowed: PNG, JPEG, WebP, TXT, MD, PDF, JSON.`, 400);
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_INLINE_UPLOAD_BYTES) {
    throw new InnovationError(`File size must be between 1 byte and 2 MB.`, 400);
  }
  if (storageUrl) {
    validateSafeUrl(storageUrl, 'Upload URL', mimeType.startsWith('image/'));
  }
}

function normalizeCategory(input?: string): InnovationCategory {
  const val = (input ?? 'artificial_intelligence').trim().toLowerCase() as InnovationCategory;
  if (!(INNOVATION_CATEGORIES as readonly string[]).includes(val)) {
    throw new InnovationError(`Invalid project category: ${input}.`, 400);
  }
  return val;
}

function clampString(v: unknown, max: number): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

function clampStringArray(v: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((item) => clampString(item, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

// ---------------------------------------------------------------------------
// Seeded Educational Challenges (deterministic, persistent)
// ---------------------------------------------------------------------------

function buildSeededChallenges(): InnovationChallenge[] {
  const now = Date.now();
  const day = 86_400_000;
  return [
    {
      id: 'chal-daily-coding',
      type: 'daily_coding',
      title: 'Daily Coding Sprint: Smart Study Timer CLI',
      description: 'Build a clean Pomodoro or spaced-repetition timer logic script in Python or JavaScript with zero external dependencies.',
      category: 'python_programming',
      difficulty: 'beginner',
      deadline: new Date(now + 2 * day).toISOString(),
      xpReward: 120,
      scoringCriteria: [
        { label: 'Correctness & Clarity', maxPoints: 35 },
        { label: 'Code Structure', maxPoints: 25 },
        { label: 'Documentation', maxPoints: 20 },
        { label: 'Learning Reflection', maxPoints: 20 },
      ],
      submissionCount: 0,
      createdAt: new Date(now).toISOString(),
    },
    {
      id: 'chal-weekly-innovation',
      type: 'weekly_innovation',
      title: 'Weekly Innovation: Campus Energy Saver',
      description: 'Design a practical prototype or app concept that reduces electricity or water waste inside schools or hostels.',
      category: 'web_development',
      difficulty: 'intermediate',
      deadline: new Date(now + 7 * day).toISOString(),
      xpReward: 250,
      scoringCriteria: [
        { label: 'Problem Relevance', maxPoints: 30 },
        { label: 'Proposed Solution', maxPoints: 30 },
        { label: 'Technical Feasibility', maxPoints: 20 },
        { label: 'Impact Potential', maxPoints: 20 },
      ],
      submissionCount: 0,
      createdAt: new Date(now).toISOString(),
    },
    {
      id: 'chal-robotics-design',
      type: 'robotics_design',
      title: 'Robotics Design: Obstacle-Avoiding Study Bot',
      description: 'Document the wiring, sensor layout, PID/decision flowchart, and safe simulation of an autonomous rover.',
      category: 'robotics',
      difficulty: 'intermediate',
      deadline: new Date(now + 10 * day).toISOString(),
      xpReward: 300,
      scoringCriteria: [
        { label: 'Sensor & Actuator Plan', maxPoints: 30 },
        { label: 'Control Logic', maxPoints: 30 },
        { label: 'Safety & Power Budget', maxPoints: 20 },
        { label: 'Presentation Quality', maxPoints: 20 },
      ],
      submissionCount: 0,
      createdAt: new Date(now).toISOString(),
    },
    {
      id: 'chal-science-model',
      type: 'science_model',
      title: 'Science Model: Clean Water Filtration Unit',
      description: 'Present a reproducible low-cost filtration model with hypothesis, materials list, observations, and conclusion.',
      category: 'science_experiments',
      difficulty: 'beginner',
      deadline: new Date(now + 12 * day).toISOString(),
      xpReward: 220,
      scoringCriteria: [
        { label: 'Scientific Method', maxPoints: 35 },
        { label: 'Materials & Reproducibility', maxPoints: 25 },
        { label: 'Observation Data', maxPoints: 20 },
        { label: 'Conclusion Clarity', maxPoints: 20 },
      ],
      submissionCount: 0,
      createdAt: new Date(now).toISOString(),
    },
    {
      id: 'chal-ai-innovation',
      type: 'ai_innovation',
      title: 'AI Innovation: Accessible Exam Revision Helper',
      description: 'Architect an ethical AI-powered study tool that helps peers revise formulas, diagrams, or regional-language concepts.',
      category: 'artificial_intelligence',
      difficulty: 'advanced',
      deadline: new Date(now + 14 * day).toISOString(),
      xpReward: 350,
      scoringCriteria: [
        { label: 'Innovation & Originality', maxPoints: 30 },
        { label: 'Ethical AI & Safety', maxPoints: 25 },
        { label: 'System Architecture', maxPoints: 25 },
        { label: 'Demo & Documentation', maxPoints: 20 },
      ],
      submissionCount: 0,
      createdAt: new Date(now).toISOString(),
    },
    {
      id: 'chal-environmental',
      type: 'environmental',
      title: 'Environmental Challenge: Zero-Plastic Classroom',
      description: 'Create an actionable IoT, app, or engineering solution that tracks and reduces single-use plastic in daily student life.',
      category: 'environmental_solutions',
      difficulty: 'intermediate',
      deadline: new Date(now + 18 * day).toISOString(),
      xpReward: 280,
      scoringCriteria: [
        { label: 'Sustainability Impact', maxPoints: 35 },
        { label: 'Measurable Metrics', maxPoints: 25 },
        { label: 'Adoption Feasibility', maxPoints: 20 },
        { label: 'Documentation', maxPoints: 20 },
      ],
      submissionCount: 0,
      createdAt: new Date(now).toISOString(),
    },
  ];
}

// ---------------------------------------------------------------------------
// Store Interface (Firestore + Test-Only Memory Store)
// ---------------------------------------------------------------------------

export interface InnovationHubStore {
  getProject(id: string): Promise<InnovationProject | null>;
  setProject(project: InnovationProject): Promise<void>;
  deleteProject(id: string): Promise<void>;
  listProjects(limit: number, cursor?: string): Promise<InnovationProject[]>;
  toggleSaveProject(ownerKey: string, projectId: string): Promise<{ saved: boolean; savedCount: number }>;
  isProjectSaved(ownerKey: string, projectId: string): Promise<boolean>;
  listSavedProjectIds(ownerKey: string): Promise<string[]>;
  appreciateProject(ownerKey: string, projectId: string): Promise<InnovationProject>;

  getMember(id: string): Promise<InnovationMember | null>;
  setMember(member: InnovationMember): Promise<void>;
  listMembers(projectId: string): Promise<InnovationMember[]>;

  getInvitation(id: string): Promise<InnovationInvitation | null>;
  setInvitation(inv: InnovationInvitation): Promise<void>;
  listInvitationsForUser(ownerKey: string): Promise<InnovationInvitation[]>;

  getTask(id: string): Promise<InnovationTask | null>;
  setTask(task: InnovationTask): Promise<void>;
  listTasks(projectId: string): Promise<InnovationTask[]>;

  getMilestone(id: string): Promise<InnovationMilestone | null>;
  setMilestone(ms: InnovationMilestone): Promise<void>;
  listMilestones(projectId: string): Promise<InnovationMilestone[]>;

  addVersion(ver: InnovationVersion): Promise<void>;
  listVersions(projectId: string): Promise<InnovationVersion[]>;

  getFeedback(id: string): Promise<InnovationFeedback | null>;
  setFeedback(fb: InnovationFeedback): Promise<void>;
  listFeedback(projectId: string): Promise<InnovationFeedback[]>;
  appreciateFeedback(ownerKey: string, feedbackId: string): Promise<InnovationFeedback>;

  listChallenges(): Promise<InnovationChallenge[]>;
  getChallenge(id: string): Promise<InnovationChallenge | null>;
  setChallenge(challenge: InnovationChallenge): Promise<void>;

  setSubmission(sub: InnovationSubmission): Promise<void>;
  listSubmissions(challengeId?: string, ownerKey?: string): Promise<InnovationSubmission[]>;

  setAchievement(ach: InnovationAchievement): Promise<void>;
  listAchievements(ownerKey: string): Promise<InnovationAchievement[]>;

  setReport(report: InnovationReport): Promise<void>;
  listReports(limit: number): Promise<InnovationReport[]>;

  setUpload(upload: InnovationUploadRecord): Promise<void>;
  listUploads(projectId: string): Promise<InnovationUploadRecord[]>;
}

const mem = {
  projects: new Map<string, InnovationProject>(),
  saved: new Set<string>(),
  members: new Map<string, InnovationMember>(),
  invitations: new Map<string, InnovationInvitation>(),
  tasks: new Map<string, InnovationTask>(),
  milestones: new Map<string, InnovationMilestone>(),
  versions: new Map<string, InnovationVersion>(),
  feedback: new Map<string, InnovationFeedback>(),
  challenges: new Map<string, InnovationChallenge>(),
  submissions: new Map<string, InnovationSubmission>(),
  achievements: new Map<string, InnovationAchievement>(),
  reports: new Map<string, InnovationReport>(),
  uploads: new Map<string, InnovationUploadRecord>(),
};

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

const memoryStore: InnovationHubStore = {
  async getProject(id) { return mem.projects.has(id) ? clone(mem.projects.get(id)!) : null; },
  async setProject(project) { mem.projects.set(project.id, clone(project)); },
  async deleteProject(id) { mem.projects.delete(id); },
  async listProjects(limit, cursor) {
    const all = Array.from(mem.projects.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const idx = cursor ? all.findIndex((p) => p.createdAt < cursor) : 0;
    const start = idx < 0 ? 0 : idx;
    return clone(all.slice(start, start + limit));
  },
  async toggleSaveProject(ownerKey, projectId) {
    const key = `${ownerKey}:${projectId}`;
    const project = mem.projects.get(projectId);
    if (!project) throw new InnovationError('Project not found.', 404);
    if (mem.saved.has(key)) {
      mem.saved.delete(key);
      project.savedCount = Math.max(0, (project.savedCount ?? 1) - 1);
      return { saved: false, savedCount: project.savedCount };
    }
    mem.saved.add(key);
    project.savedCount = (project.savedCount ?? 0) + 1;
    return { saved: true, savedCount: project.savedCount };
  },
  async isProjectSaved(ownerKey, projectId) { return mem.saved.has(`${ownerKey}:${projectId}`); },
  async listSavedProjectIds(ownerKey) {
    const prefix = `${ownerKey}:`;
    return Array.from(mem.saved).filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length));
  },
  async appreciateProject(ownerKey, projectId) {
    const project = mem.projects.get(projectId);
    if (!project) throw new InnovationError('Project not found.', 404);
    if (!project.appreciatedBy.includes(ownerKey)) {
      project.appreciatedBy.push(ownerKey);
      project.appreciations += 1;
      mem.projects.set(projectId, clone(project));
    }
    return clone(project);
  },
  async getMember(id) { return mem.members.has(id) ? clone(mem.members.get(id)!) : null; },
  async setMember(member) { mem.members.set(member.id, clone(member)); },
  async listMembers(projectId) {
    return clone(Array.from(mem.members.values()).filter((m) => m.projectId === projectId));
  },
  async getInvitation(id) { return mem.invitations.has(id) ? clone(mem.invitations.get(id)!) : null; },
  async setInvitation(inv) { mem.invitations.set(inv.id, clone(inv)); },
  async listInvitationsForUser(ownerKey) {
    return clone(Array.from(mem.invitations.values()).filter((i) => i.inviteeKey === ownerKey).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  },
  async getTask(id) { return mem.tasks.has(id) ? clone(mem.tasks.get(id)!) : null; },
  async setTask(task) { mem.tasks.set(task.id, clone(task)); },
  async listTasks(projectId) {
    return clone(Array.from(mem.tasks.values()).filter((t) => t.projectId === projectId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  },
  async getMilestone(id) { return mem.milestones.has(id) ? clone(mem.milestones.get(id)!) : null; },
  async setMilestone(ms) { mem.milestones.set(ms.id, clone(ms)); },
  async listMilestones(projectId) {
    return clone(Array.from(mem.milestones.values()).filter((m) => m.projectId === projectId).sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
  },
  async addVersion(ver) { mem.versions.set(ver.id, clone(ver)); },
  async listVersions(projectId) {
    return clone(Array.from(mem.versions.values()).filter((v) => v.projectId === projectId).sort((a, b) => b.version - a.version));
  },
  async getFeedback(id) { return mem.feedback.has(id) ? clone(mem.feedback.get(id)!) : null; },
  async setFeedback(fb) { mem.feedback.set(fb.id, clone(fb)); },
  async listFeedback(projectId) {
    return clone(Array.from(mem.feedback.values()).filter((f) => f.projectId === projectId).sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
  },
  async appreciateFeedback(ownerKey, feedbackId) {
    const fb = mem.feedback.get(feedbackId);
    if (!fb) throw new InnovationError('Feedback not found.', 404);
    if (!fb.appreciatedBy.includes(ownerKey)) {
      fb.appreciatedBy.push(ownerKey);
      fb.appreciations += 1;
      mem.feedback.set(feedbackId, clone(fb));
    }
    return clone(fb);
  },
  async listChallenges() {
    if (mem.challenges.size === 0) {
      for (const c of buildSeededChallenges()) mem.challenges.set(c.id, c);
    }
    return clone(Array.from(mem.challenges.values()));
  },
  async getChallenge(id) {
    await this.listChallenges();
    return mem.challenges.has(id) ? clone(mem.challenges.get(id)!) : null;
  },
  async setChallenge(challenge) { mem.challenges.set(challenge.id, clone(challenge)); },
  async setSubmission(sub) { mem.submissions.set(sub.id, clone(sub)); },
  async listSubmissions(challengeId, ownerKey) {
    return clone(Array.from(mem.submissions.values()).filter((s) =>
      (!challengeId || s.challengeId === challengeId) && (!ownerKey || s.ownerKey === ownerKey)
    ).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  },
  async setAchievement(ach) { mem.achievements.set(ach.id, clone(ach)); },
  async listAchievements(ownerKey) {
    return clone(Array.from(mem.achievements.values()).filter((a) => a.ownerKey === ownerKey).sort((a, b) => b.issuedAt.localeCompare(a.issuedAt)));
  },
  async setReport(report) { mem.reports.set(report.id, clone(report)); },
  async listReports(limit) {
    return clone(Array.from(mem.reports.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit));
  },
  async setUpload(upload) { mem.uploads.set(upload.id, clone(upload)); },
  async listUploads(projectId) {
    return clone(Array.from(mem.uploads.values()).filter((u) => u.projectId === projectId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  },
};

export function resetInnovationHubMemoryStoreForTests(): void {
  Object.values(mem).forEach((v) => {
    if (v instanceof Map) v.clear();
    if (v instanceof Set) v.clear();
  });
}

function liveFirestoreStore(): InnovationHubStore | null {
  const status = getFirebaseAdminStatus();
  if (!status.configured || !getApps().length) return null;
  const db = getFirestore();
  const docData = <T>(snap: FirebaseFirestore.DocumentSnapshot): T | null => (snap.exists ? (snap.data() as T) : null);

  return {
    async getProject(id) { return docData<InnovationProject>(await db.collection('akatsuki_innovation_projects').doc(id).get()); },
    async setProject(project) { await db.collection('akatsuki_innovation_projects').doc(project.id).set(project, { merge: true }); },
    async deleteProject(id) { await db.collection('akatsuki_innovation_projects').doc(id).delete(); },
    async listProjects(limit, cursor) {
      let q: FirebaseFirestore.Query = db.collection('akatsuki_innovation_projects').orderBy('createdAt', 'desc');
      if (cursor) q = q.startAfter(cursor);
      const snap = await q.limit(limit).get();
      return snap.docs.map((d) => d.data() as InnovationProject);
    },
    async toggleSaveProject(ownerKey, projectId) {
      const saveId = crypto.createHash('sha256').update(`${ownerKey}:${projectId}`).digest('hex');
      const saveRef = db.collection('akatsuki_innovation_saved').doc(saveId);
      const projRef = db.collection('akatsuki_innovation_projects').doc(projectId);
      return db.runTransaction(async (tx) => {
        const [saveSnap, projSnap] = await Promise.all([tx.get(saveRef), tx.get(projRef)]);
        if (!projSnap.exists) throw new InnovationError('Project not found.', 404);
        const proj = projSnap.data() as InnovationProject;
        if (saveSnap.exists) {
          tx.delete(saveRef);
          const savedCount = Math.max(0, (proj.savedCount ?? 1) - 1);
          tx.update(projRef, { savedCount });
          return { saved: false, savedCount };
        }
        tx.set(saveRef, { ownerKey, projectId, createdAt: new Date().toISOString() });
        const savedCount = (proj.savedCount ?? 0) + 1;
        tx.update(projRef, { savedCount });
        return { saved: true, savedCount };
      });
    },
    async isProjectSaved(ownerKey, projectId) {
      const saveId = crypto.createHash('sha256').update(`${ownerKey}:${projectId}`).digest('hex');
      return (await db.collection('akatsuki_innovation_saved').doc(saveId).get()).exists;
    },
    async listSavedProjectIds(ownerKey) {
      const snap = await db.collection('akatsuki_innovation_saved').where('ownerKey', '==', ownerKey).get();
      return snap.docs.map((d) => (d.data() as { projectId: string }).projectId);
    },
    async appreciateProject(ownerKey, projectId) {
      const projRef = db.collection('akatsuki_innovation_projects').doc(projectId);
      return db.runTransaction(async (tx) => {
        const snap = await tx.get(projRef);
        if (!snap.exists) throw new InnovationError('Project not found.', 404);
        const proj = snap.data() as InnovationProject;
        proj.appreciatedBy ??= [];
        if (!proj.appreciatedBy.includes(ownerKey)) {
          proj.appreciatedBy.push(ownerKey);
          proj.appreciations = (proj.appreciations ?? 0) + 1;
          tx.update(projRef, { appreciatedBy: proj.appreciatedBy, appreciations: proj.appreciations });
        }
        return proj;
      });
    },
    async getMember(id) { return docData<InnovationMember>(await db.collection('akatsuki_innovation_members').doc(id).get()); },
    async setMember(member) { await db.collection('akatsuki_innovation_members').doc(member.id).set(member, { merge: true }); },
    async listMembers(projectId) {
      const snap = await db.collection('akatsuki_innovation_members').where('projectId', '==', projectId).get();
      return snap.docs.map((d) => d.data() as InnovationMember);
    },
    async getInvitation(id) { return docData<InnovationInvitation>(await db.collection('akatsuki_innovation_invitations').doc(id).get()); },
    async setInvitation(inv) { await db.collection('akatsuki_innovation_invitations').doc(inv.id).set(inv, { merge: true }); },
    async listInvitationsForUser(ownerKey) {
      const snap = await db.collection('akatsuki_innovation_invitations').where('inviteeKey', '==', ownerKey).get();
      return snap.docs.map((d) => d.data() as InnovationInvitation).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async getTask(id) { return docData<InnovationTask>(await db.collection('akatsuki_innovation_tasks').doc(id).get()); },
    async setTask(task) { await db.collection('akatsuki_innovation_tasks').doc(task.id).set(task, { merge: true }); },
    async listTasks(projectId) {
      const snap = await db.collection('akatsuki_innovation_tasks').where('projectId', '==', projectId).get();
      return snap.docs.map((d) => d.data() as InnovationTask).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async getMilestone(id) { return docData<InnovationMilestone>(await db.collection('akatsuki_innovation_milestones').doc(id).get()); },
    async setMilestone(ms) { await db.collection('akatsuki_innovation_milestones').doc(ms.id).set(ms, { merge: true }); },
    async listMilestones(projectId) {
      const snap = await db.collection('akatsuki_innovation_milestones').where('projectId', '==', projectId).get();
      return snap.docs.map((d) => d.data() as InnovationMilestone).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    },
    async addVersion(ver) { await db.collection('akatsuki_innovation_versions').doc(ver.id).set(ver); },
    async listVersions(projectId) {
      const snap = await db.collection('akatsuki_innovation_versions').where('projectId', '==', projectId).get();
      return snap.docs.map((d) => d.data() as InnovationVersion).sort((a, b) => b.version - a.version);
    },
    async getFeedback(id) { return docData<InnovationFeedback>(await db.collection('akatsuki_innovation_feedback').doc(id).get()); },
    async setFeedback(fb) { await db.collection('akatsuki_innovation_feedback').doc(fb.id).set(fb, { merge: true }); },
    async listFeedback(projectId) {
      const snap = await db.collection('akatsuki_innovation_feedback').where('projectId', '==', projectId).get();
      return snap.docs.map((d) => d.data() as InnovationFeedback).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    },
    async appreciateFeedback(ownerKey, feedbackId) {
      const ref = db.collection('akatsuki_innovation_feedback').doc(feedbackId);
      return db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists) throw new InnovationError('Feedback not found.', 404);
        const fb = snap.data() as InnovationFeedback;
        fb.appreciatedBy ??= [];
        if (!fb.appreciatedBy.includes(ownerKey)) {
          fb.appreciatedBy.push(ownerKey);
          fb.appreciations = (fb.appreciations ?? 0) + 1;
          tx.update(ref, { appreciatedBy: fb.appreciatedBy, appreciations: fb.appreciations });
        }
        return fb;
      });
    },
    async listChallenges() {
      const col = db.collection('akatsuki_innovation_challenges');
      const snap = await col.get();
      if (snap.empty) {
        const seeds = buildSeededChallenges();
        await Promise.all(seeds.map((c) => col.doc(c.id).set(c)));
        return seeds;
      }
      return snap.docs.map((d) => d.data() as InnovationChallenge);
    },
    async getChallenge(id) {
      const snap = await db.collection('akatsuki_innovation_challenges').doc(id).get();
      if (!snap.exists) {
        await this.listChallenges();
        const retry = await db.collection('akatsuki_innovation_challenges').doc(id).get();
        return docData<InnovationChallenge>(retry);
      }
      return docData<InnovationChallenge>(snap);
    },
    async setChallenge(challenge) { await db.collection('akatsuki_innovation_challenges').doc(challenge.id).set(challenge, { merge: true }); },
    async setSubmission(sub) { await db.collection('akatsuki_innovation_submissions').doc(sub.id).set(sub, { merge: true }); },
    async listSubmissions(challengeId, ownerKey) {
      let q: FirebaseFirestore.Query = db.collection('akatsuki_innovation_submissions');
      if (challengeId) q = q.where('challengeId', '==', challengeId);
      if (ownerKey) q = q.where('ownerKey', '==', ownerKey);
      const snap = await q.get();
      return snap.docs.map((d) => d.data() as InnovationSubmission).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async setAchievement(ach) { await db.collection('akatsuki_innovation_achievements').doc(ach.id).set(ach, { merge: true }); },
    async listAchievements(ownerKey) {
      const snap = await db.collection('akatsuki_innovation_achievements').where('ownerKey', '==', ownerKey).get();
      return snap.docs.map((d) => d.data() as InnovationAchievement).sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
    },
    async setReport(report) { await db.collection('akatsuki_innovation_reports').doc(report.id).set(report, { merge: true }); },
    async listReports(limit) {
      const snap = await db.collection('akatsuki_innovation_reports').orderBy('createdAt', 'desc').limit(limit).get();
      return snap.docs.map((d) => d.data() as InnovationReport);
    },
    async setUpload(upload) { await db.collection('akatsuki_innovation_uploads').doc(upload.id).set(upload); },
    async listUploads(projectId) {
      const snap = await db.collection('akatsuki_innovation_uploads').where('projectId', '==', projectId).get();
      return snap.docs.map((d) => d.data() as InnovationUploadRecord).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
  };
}

function getStore(): InnovationHubStore {
  const live = liveFirestoreStore();
  if (live) return live;
  if (process.env.NODE_ENV === 'test' || process.env.NODE_TEST_CONTEXT) return memoryStore;
  throw new InnovationError('Firestore is unavailable. Innovation Hub storage cannot continue.', 503);
}

// ---------------------------------------------------------------------------
// Helpers: Public Projection, Authorization, Achievements
// ---------------------------------------------------------------------------

function memberDocId(projectId: string, ownerKey: string): string {
  return crypto.createHash('sha256').update(`${projectId}:${ownerKey}`).digest('hex').slice(0, 32);
}

async function grantBadgeIfMissing(
  ownerKey: string,
  alias: string,
  badgeId: string,
  title: string,
  description: string,
  kind: 'badge' | 'certificate' = 'badge',
  projectId?: string
): Promise<InnovationAchievement | null> {
  const store = getStore();
  const existing = await store.listAchievements(ownerKey);
  if (existing.some((a) => a.badgeId === badgeId && (!projectId || a.projectId === projectId))) {
    return null;
  }
  const ach: InnovationAchievement = {
    id: crypto.randomUUID(),
    ownerKey,
    alias,
    badgeId,
    title,
    description,
    kind,
    ...(projectId ? { projectId } : {}),
    disclaimer: IN_APP_CERTIFICATE_DISCLAIMER,
    issuedAt: new Date().toISOString(),
  };
  await store.setAchievement(ach);
  return ach;
}

function publicProject(project: InnovationProject, ownerKey: string, isSaved: boolean, memberRole?: InnovationMemberRole | null) {
  const { authorKey, appreciatedBy, ...rest } = project;
  return {
    ...rest,
    categoryLabel: INNOVATION_CATEGORY_LABELS[project.category],
    isOwner: authorKey === ownerKey,
    hasAppreciated: (appreciatedBy ?? []).includes(ownerKey),
    isSaved,
    myRole: authorKey === ownerKey ? 'owner' : (memberRole ?? null),
  };
}

async function requireMember(projectId: string, ownerKey: string): Promise<{ project: InnovationProject; member: InnovationMember | null; isOwner: boolean }> {
  const store = getStore();
  const project = await store.getProject(projectId);
  if (!project || project.moderationStatus === 'removed') {
    throw new InnovationError('Project not found.', 404);
  }
  if (project.authorKey === ownerKey) {
    return { project, member: null, isOwner: true };
  }
  const member = await store.getMember(memberDocId(projectId, ownerKey));
  if (!member || member.status !== 'active') {
    throw new InnovationError('Only authorized project team members can modify this project.', 403);
  }
  return { project, member, isOwner: false };
}

async function requireOwnerOrLead(projectId: string, ownerKey: string): Promise<{ project: InnovationProject; isOwner: boolean }> {
  const { project, member, isOwner } = await requireMember(projectId, ownerKey);
  if (isOwner || member?.role === 'lead') {
    return { project, isOwner };
  }
  throw new InnovationError('Only the project owner or team lead can perform this action.', 403);
}

async function bumpVersion(project: InnovationProject, authorAlias: string, summary: string): Promise<void> {
  const store = getStore();
  await store.addVersion({
    id: crypto.randomUUID(),
    projectId: project.id,
    version: project.version,
    summary: summary.slice(0, 240),
    authorAlias,
    snapshotTitle: project.title,
    snapshotStatus: project.status,
    snapshotProgress: project.progressPercent,
    createdAt: new Date().toISOString(),
  });
}

// ---------------------------------------------------------------------------
// Public Service Functions
// ---------------------------------------------------------------------------

export async function getInnovationHubOverview(
  ownerKey: string,
  filters?: {
    tab?: 'discover' | 'featured' | 'trending' | 'recent' | 'saved' | 'mine';
    category?: string;
    status?: string;
    query?: string;
    limit?: number;
    cursor?: string;
  }
) {
  const store = getStore();
  const profile = await getOrCreateCommunityProfile(ownerKey);
  const limit = Math.max(1, Math.min(50, filters?.limit ?? 30));
  const query = (filters?.query ?? '').trim().toLowerCase();
  const savedIds = new Set(await store.listSavedProjectIds(ownerKey));

  const allRaw = await store.listProjects(100, filters?.cursor);
  let visible = allRaw.filter((p) => {
    if (p.moderationStatus === 'removed') return false;
    if (profile.blockedAliases.includes(p.authorAlias)) return false;
    if (profile.blockedOwnerKeys.includes(p.authorKey)) return false;
    if (p.status === 'draft' && p.authorKey !== ownerKey) return false;
    return true;
  });

  if (filters?.tab === 'mine') visible = visible.filter((p) => p.authorKey === ownerKey);
  else if (filters?.tab === 'saved') visible = visible.filter((p) => savedIds.has(p.id));
  else if (filters?.tab === 'featured') visible = visible.filter((p) => p.featured || p.appreciations >= 3 || p.status === 'completed');
  else if (filters?.tab === 'trending') {
    visible = [...visible].sort((a, b) => (b.appreciations * 2 + b.feedbackCount + b.savedCount) - (a.appreciations * 2 + a.feedbackCount + a.savedCount));
  } else if (filters?.tab === 'recent') {
    visible = [...visible].filter((p) => p.status !== 'draft').sort((a, b) => (b.publishedAt ?? b.createdAt).localeCompare(a.publishedAt ?? a.createdAt));
  }

  if (filters?.category && filters.category !== 'all') {
    visible = visible.filter((p) => p.category === filters.category);
  }
  if (filters?.status && filters.status !== 'all') {
    visible = visible.filter((p) => p.status === filters.status);
  }
  if (query) {
    visible = visible.filter((p) =>
      p.title.toLowerCase().includes(query)
      || p.description.toLowerCase().includes(query)
      || p.technologies.some((t) => t.toLowerCase().includes(query))
      || INNOVATION_CATEGORY_LABELS[p.category].toLowerCase().includes(query)
    );
  }

  const projects = visible.slice(0, limit).map((p) => publicProject(p, ownerKey, savedIds.has(p.id)));
  const [challenges, achievements, invitations] = await Promise.all([
    store.listChallenges(),
    store.listAchievements(ownerKey),
    store.listInvitationsForUser(ownerKey),
  ]);

  const safeInvitations = invitations
    .filter((i) => i.status === 'pending')
    .map(({ inviterKey: _ik, inviteeKey: _ek, ...rest }) => rest);

  return {
    categories: INNOVATION_CATEGORIES.map((id) => ({ id, label: INNOVATION_CATEGORY_LABELS[id] })),
    projects,
    challenges,
    achievements: achievements.map(({ ownerKey: _ok, ...rest }) => rest),
    invitations: safeInvitations,
    certificateDisclaimer: IN_APP_CERTIFICATE_DISCLAIMER,
    nextCursor: visible.length > limit ? projects[projects.length - 1]?.createdAt ?? null : null,
  };
}

export async function createInnovationProject(
  ownerKey: string,
  input: {
    title?: string;
    description?: string;
    problemStatement?: string;
    proposedSolution?: string;
    category?: string;
    technologies?: string[];
    requiredMaterials?: string[];
    sourceCode?: string;
    sourceLanguage?: string;
    images?: string[];
    demoVideoUrl?: string;
    documentation?: string;
    learningObjectives?: string;
    progressPercent?: number;
    status?: InnovationProjectStatus;
    isTeam?: boolean;
    sourceModule?: InnovationSourceModule;
    sourceRefId?: string;
    copyrightAcknowledged?: boolean;
    milestones?: { title: string; description?: string; targetDate?: string }[];
  }
) {
  const store = getStore();
  const profile = await getOrCreateCommunityProfile(ownerKey);

  const title = clampString(input.title, 120);
  const description = clampString(input.description, 2000);
  if (title.length < 3) throw new InnovationError('Project title must be at least 3 characters.', 400);
  if (description.length < 10) throw new InnovationError('Project description must be at least 10 characters.', 400);

  const problemStatement = clampString(input.problemStatement, 1200);
  const proposedSolution = clampString(input.proposedSolution, 1200);
  const documentation = clampString(input.documentation, 5000);
  const learningObjectives = clampString(input.learningObjectives, 800);
  const sourceCode = clampString(input.sourceCode, 15000);
  const sourceLanguage = clampString(input.sourceLanguage, 40) || 'python';
  const category = normalizeCategory(input.category);

  // Safety checks
  checkTextSafety(title, 'title');
  checkTextSafety(description, 'description');
  checkTextSafety(problemStatement, 'problem statement');
  checkTextSafety(proposedSolution, 'proposed solution');
  checkTextSafety(documentation, 'documentation');
  checkTextSafety(learningObjectives, 'learning objectives');
  checkSourceCodeSecrets(sourceCode);

  const images = clampStringArray(input.images, 5, 2_800_000).map((url) => validateSafeUrl(url, 'Project image', true));
  const demoVideoUrl = validateSafeUrl(clampString(input.demoVideoUrl, 500), 'Demo video URL', false);
  const technologies = clampStringArray(input.technologies, 16, 40);
  const requiredMaterials = clampStringArray(input.requiredMaterials, 24, 80);

  const requestedStatus: InnovationProjectStatus =
    input.status === 'published' || input.status === 'completed' ? input.status : 'draft';
  if (requestedStatus !== 'draft' && input.copyrightAcknowledged === false) {
    throw new InnovationError('Please acknowledge original work / copyright awareness before publishing.', 400);
  }

  const now = new Date().toISOString();
  const project: InnovationProject = {
    id: crypto.randomUUID(),
    authorKey: ownerKey,
    authorAlias: profile.pseudonymousAlias,
    title,
    description,
    problemStatement,
    proposedSolution,
    category,
    technologies,
    requiredMaterials,
    sourceCode,
    sourceLanguage,
    images,
    demoVideoUrl,
    documentation,
    learningObjectives,
    progressPercent: Math.max(0, Math.min(100, Math.round(Number(input.progressPercent ?? (requestedStatus === 'completed' ? 100 : 10))))),
    status: requestedStatus,
    isTeam: Boolean(input.isTeam),
    sourceModule: input.sourceModule ?? 'manual',
    sourceRefId: clampString(input.sourceRefId, 120),
    copyrightAcknowledged: Boolean(input.copyrightAcknowledged),
    featured: false,
    appreciations: 0,
    appreciatedBy: [],
    savedCount: 0,
    feedbackCount: 0,
    version: 1,
    moderationStatus: 'approved',
    createdAt: now,
    updatedAt: now,
    ...(requestedStatus !== 'draft' ? { publishedAt: now } : {}),
  };

  await store.setProject(project);
  await store.setMember({
    id: memberDocId(project.id, ownerKey),
    projectId: project.id,
    ownerKey,
    alias: profile.pseudonymousAlias,
    role: 'owner',
    status: 'active',
    contributions: 1,
    joinedAt: now,
  });

  if (Array.isArray(input.milestones)) {
    for (const ms of input.milestones.slice(0, 12)) {
      const msTitle = clampString(ms.title, 100);
      if (!msTitle) continue;
      checkTextSafety(msTitle, 'milestone title');
      await store.setMilestone({
        id: crypto.randomUUID(),
        projectId: project.id,
        title: msTitle,
        description: clampString(ms.description, 400),
        targetDate: clampString(ms.targetDate, 40),
        completed: false,
        createdAt: now,
      });
    }
  }

  await bumpVersion(project, profile.pseudonymousAlias, 'Initial project created');
  await grantBadgeIfMissing(ownerKey, profile.pseudonymousAlias, 'first_innovator', 'First Innovator', 'Created your first Innovation Hub project.');
  if (requestedStatus !== 'draft') {
    await grantBadgeIfMissing(ownerKey, profile.pseudonymousAlias, 'published_creator', 'Published Creator', 'Published an original innovation project for peer learning.');
  }
  if (requestedStatus === 'completed') {
    await grantBadgeIfMissing(ownerKey, profile.pseudonymousAlias, 'completed_builder', 'Completed Builder', 'Completed an Innovation Hub project.', 'certificate', project.id);
  }

  void awardProgressionEvent(ownerKey, {
    idempotencyKey: `innovation-project:${project.id}`,
    sourceModule: 'akatsuki-community',
    activityType: 'innovation_project_created',
    xpAmount: requestedStatus === 'completed' ? 80 : 40,
    description: `Created innovation project: ${project.title}`,
  }).catch(() => undefined);

  return { project: publicProject(project, ownerKey, false, 'owner') };
}

export async function getInnovationProjectDetail(ownerKey: string, projectId: string) {
  const store = getStore();
  const project = await store.getProject(projectId);
  if (!project || project.moderationStatus === 'removed') {
    throw new InnovationError('Project not found.', 404);
  }
  if (project.status === 'draft' && project.authorKey !== ownerKey) {
    const member = await store.getMember(memberDocId(projectId, ownerKey));
    if (!member || member.status !== 'active') {
      throw new InnovationError('This draft project is private to its author and team.', 403);
    }
  }

  const [members, tasks, milestones, versions, feedback, uploads, isSaved] = await Promise.all([
    store.listMembers(projectId),
    store.listTasks(projectId),
    store.listMilestones(projectId),
    store.listVersions(projectId),
    store.listFeedback(projectId),
    store.listUploads(projectId),
    store.isProjectSaved(ownerKey, projectId),
  ]);

  const myMember = members.find((m) => m.ownerKey === ownerKey && m.status === 'active');

  return {
    project: publicProject(project, ownerKey, isSaved, myMember?.role ?? null),
    members: members.map(({ ownerKey: mk, ...rest }) => ({ ...rest, isMe: mk === ownerKey })),
    tasks: tasks.map(({ assigneeKey: _ak, createdByKey: _ck, ...rest }) => rest),
    milestones,
    versions,
    feedback: feedback
      .filter((f) => f.moderationStatus !== 'removed')
      .map(({ authorKey: fk, appreciatedBy, ...rest }) => ({
        ...rest,
        isOwner: fk === ownerKey,
        hasAppreciated: (appreciatedBy ?? []).includes(ownerKey),
      })),
    uploads: uploads.map(({ ownerKey: _ok, ...rest }) => rest),
    safetyNote: 'Uploaded source code is displayed strictly as static text and is never executed directly on the server.',
  };
}

export async function updateInnovationProject(
  ownerKey: string,
  projectId: string,
  patch: Partial<{
    title: string;
    description: string;
    problemStatement: string;
    proposedSolution: string;
    category: string;
    technologies: string[];
    requiredMaterials: string[];
    sourceCode: string;
    sourceLanguage: string;
    images: string[];
    demoVideoUrl: string;
    documentation: string;
    learningObjectives: string;
    progressPercent: number;
    status: InnovationProjectStatus;
    isTeam: boolean;
    copyrightAcknowledged: boolean;
    versionSummary: string;
  }>
) {
  const store = getStore();
  const profile = await getOrCreateCommunityProfile(ownerKey);
  const { project } = await requireMember(projectId, ownerKey);

  // Only owner/lead can change title/status/delete/publish
  const isOwnerOrLead = project.authorKey === ownerKey || (await store.getMember(memberDocId(projectId, ownerKey)))?.role === 'lead';
  if ((patch.status !== undefined || patch.isTeam !== undefined) && !isOwnerOrLead) {
    throw new InnovationError('Only the project owner or team lead can change project status or team settings.', 403);
  }

  if (patch.title !== undefined) {
    const t = clampString(patch.title, 120);
    if (t.length < 3) throw new InnovationError('Project title must be at least 3 characters.', 400);
    checkTextSafety(t, 'title');
    project.title = t;
  }
  if (patch.description !== undefined) {
    const d = clampString(patch.description, 2000);
    checkTextSafety(d, 'description');
    project.description = d;
  }
  if (patch.problemStatement !== undefined) {
    const ps = clampString(patch.problemStatement, 1200);
    checkTextSafety(ps, 'problem statement');
    project.problemStatement = ps;
  }
  if (patch.proposedSolution !== undefined) {
    const sol = clampString(patch.proposedSolution, 1200);
    checkTextSafety(sol, 'proposed solution');
    project.proposedSolution = sol;
  }
  if (patch.category !== undefined) project.category = normalizeCategory(patch.category);
  if (patch.technologies !== undefined) project.technologies = clampStringArray(patch.technologies, 16, 40);
  if (patch.requiredMaterials !== undefined) project.requiredMaterials = clampStringArray(patch.requiredMaterials, 24, 80);
  if (patch.sourceCode !== undefined) {
    const code = clampString(patch.sourceCode, 15000);
    checkSourceCodeSecrets(code);
    project.sourceCode = code;
  }
  if (patch.sourceLanguage !== undefined) project.sourceLanguage = clampString(patch.sourceLanguage, 40);
  if (patch.images !== undefined) {
    project.images = clampStringArray(patch.images, 5, 2_800_000).map((url) => validateSafeUrl(url, 'Project image', true));
  }
  if (patch.demoVideoUrl !== undefined) {
    project.demoVideoUrl = validateSafeUrl(clampString(patch.demoVideoUrl, 500), 'Demo video URL', false);
  }
  if (patch.documentation !== undefined) {
    const doc = clampString(patch.documentation, 5000);
    checkTextSafety(doc, 'documentation');
    project.documentation = doc;
  }
  if (patch.learningObjectives !== undefined) {
    const obj = clampString(patch.learningObjectives, 800);
    checkTextSafety(obj, 'learning objectives');
    project.learningObjectives = obj;
  }
  if (patch.progressPercent !== undefined) {
    project.progressPercent = Math.max(0, Math.min(100, Math.round(Number(patch.progressPercent))));
  }
  if (patch.isTeam !== undefined) project.isTeam = Boolean(patch.isTeam);
  if (patch.copyrightAcknowledged !== undefined) project.copyrightAcknowledged = Boolean(patch.copyrightAcknowledged);

  if (patch.status !== undefined) {
    if (!['draft', 'published', 'completed'].includes(patch.status)) {
      throw new InnovationError('Invalid project status.', 400);
    }
    if (patch.status !== 'draft' && !project.publishedAt) {
      project.publishedAt = new Date().toISOString();
    }
    project.status = patch.status;
    if (patch.status === 'completed') project.progressPercent = 100;
  }

  project.version += 1;
  project.updatedAt = new Date().toISOString();
  await store.setProject(project);
  await bumpVersion(project, profile.pseudonymousAlias, clampString(patch.versionSummary, 180) || 'Updated project details');

  if (patch.status === 'published') {
    await grantBadgeIfMissing(ownerKey, profile.pseudonymousAlias, 'published_creator', 'Published Creator', 'Published an original innovation project for peer learning.');
  }
  if (patch.status === 'completed') {
    await grantBadgeIfMissing(ownerKey, profile.pseudonymousAlias, 'completed_builder', 'Completed Builder', `Completed "${project.title}".`, 'certificate', project.id);
  }

  const isSaved = await store.isProjectSaved(ownerKey, projectId);
  return { project: publicProject(project, ownerKey, isSaved) };
}

export async function deleteInnovationProject(ownerKey: string, projectId: string) {
  const store = getStore();
  const project = await store.getProject(projectId);
  if (!project) throw new InnovationError('Project not found.', 404);
  if (project.authorKey !== ownerKey) {
    throw new InnovationError('Only the project owner can delete this project.', 403);
  }
  await store.deleteProject(projectId);
  return { deleted: true, projectId };
}

export async function appreciateInnovationProject(ownerKey: string, projectId: string) {
  const store = getStore();
  const updated = await store.appreciateProject(ownerKey, projectId);
  const isSaved = await store.isProjectSaved(ownerKey, projectId);
  return { project: publicProject(updated, ownerKey, isSaved) };
}

export async function toggleSaveInnovationProject(ownerKey: string, projectId: string) {
  return getStore().toggleSaveProject(ownerKey, projectId);
}

// ---------------------------------------------------------------------------
// Collaboration: Invitations, Roles, Tasks, Milestones, Feedback
// ---------------------------------------------------------------------------

export async function inviteProjectMember(
  ownerKey: string,
  projectId: string,
  input: { inviteeKey?: string; role?: Exclude<InnovationMemberRole, 'owner'> }
) {
  const store = getStore();
  const { project } = await requireOwnerOrLead(projectId, ownerKey);
  const inviterProfile = await getOrCreateCommunityProfile(ownerKey);

  const inviteeKey = clampString(input.inviteeKey, 128);
  if (!inviteeKey) throw new InnovationError('Invitee identifier is required.', 400);
  if (inviteeKey === ownerKey) throw new InnovationError('You cannot invite yourself.', 400);

  const role: Exclude<InnovationMemberRole, 'owner'> =
    input.role && ['lead', 'developer', 'researcher', 'designer', 'member'].includes(input.role)
      ? input.role
      : 'member';

  const inviteeProfile = await getOrCreateCommunityProfile(inviteeKey);
  const inv: InnovationInvitation = {
    id: crypto.randomUUID(),
    projectId,
    projectTitle: project.title,
    inviterKey: ownerKey,
    inviterAlias: inviterProfile.pseudonymousAlias,
    inviteeKey,
    inviteeAlias: inviteeProfile.pseudonymousAlias,
    role,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  await store.setInvitation(inv);

  if (!project.isTeam) {
    project.isTeam = true;
    await store.setProject(project);
  }
  await grantBadgeIfMissing(ownerKey, inviterProfile.pseudonymousAlias, 'team_builder', 'Team Builder', 'Invited collaborators to an Innovation Hub team project.');

  const { inviterKey: _ik, inviteeKey: _ek, ...safeInv } = inv;
  return { invitation: safeInv };
}

export async function respondProjectInvitation(ownerKey: string, invitationId: string, accept: boolean) {
  const store = getStore();
  const inv = await store.getInvitation(invitationId);
  if (!inv) throw new InnovationError('Invitation not found.', 404);
  if (inv.inviteeKey !== ownerKey) throw new InnovationError('This invitation does not belong to your account.', 403);
  if (inv.status !== 'pending') throw new InnovationError('This invitation has already been responded to.', 409);

  const now = new Date().toISOString();
  inv.status = accept ? 'accepted' : 'declined';
  inv.respondedAt = now;
  await store.setInvitation(inv);

  if (accept) {
    const profile = await getOrCreateCommunityProfile(ownerKey);
    await store.setMember({
      id: memberDocId(inv.projectId, ownerKey),
      projectId: inv.projectId,
      ownerKey,
      alias: profile.pseudonymousAlias,
      role: inv.role,
      status: 'active',
      contributions: 0,
      joinedAt: now,
    });
  }

  return { status: inv.status, projectId: inv.projectId, role: inv.role };
}

export async function addProjectTask(
  ownerKey: string,
  projectId: string,
  input: { title?: string; description?: string; assigneeAlias?: string; priority?: 'low' | 'medium' | 'high'; dueDate?: string }
) {
  const store = getStore();
  await requireMember(projectId, ownerKey);
  const profile = await getOrCreateCommunityProfile(ownerKey);
  const title = clampString(input.title, 120);
  if (title.length < 3) throw new InnovationError('Task title must be at least 3 characters.', 400);
  checkTextSafety(title, 'task title');
  const description = clampString(input.description, 400);
  checkTextSafety(description, 'task description');

  const now = new Date().toISOString();
  const task: InnovationTask = {
    id: crypto.randomUUID(),
    projectId,
    title,
    description,
    assigneeKey: '',
    assigneeAlias: clampString(input.assigneeAlias, 60) || profile.pseudonymousAlias,
    status: 'todo',
    priority: input.priority && ['low', 'medium', 'high'].includes(input.priority) ? input.priority : 'medium',
    dueDate: clampString(input.dueDate, 40),
    createdByKey: ownerKey,
    createdAt: now,
    updatedAt: now,
  };
  await store.setTask(task);
  const { assigneeKey: _ak, createdByKey: _ck, ...safe } = task;
  return { task: safe };
}

export async function updateProjectTask(
  ownerKey: string,
  projectId: string,
  taskId: string,
  patch: { status?: 'todo' | 'in_progress' | 'done'; title?: string; priority?: 'low' | 'medium' | 'high' }
) {
  const store = getStore();
  const { member, isOwner } = await requireMember(projectId, ownerKey);
  const task = await store.getTask(taskId);
  if (!task || task.projectId !== projectId) throw new InnovationError('Task not found.', 404);
  if (patch.status && ['todo', 'in_progress', 'done'].includes(patch.status)) task.status = patch.status;
  if (patch.title) {
    checkTextSafety(patch.title, 'task title');
    task.title = clampString(patch.title, 120);
  }
  if (patch.priority && ['low', 'medium', 'high'].includes(patch.priority)) task.priority = patch.priority;
  task.updatedAt = new Date().toISOString();
  await store.setTask(task);

  if (!isOwner && member) {
    member.contributions += 1;
    await store.setMember(member);
  }

  const { assigneeKey: _ak, createdByKey: _ck, ...safe } = task;
  return { task: safe };
}

export async function addProjectMilestone(
  ownerKey: string,
  projectId: string,
  input: { title?: string; description?: string; targetDate?: string }
) {
  const store = getStore();
  await requireMember(projectId, ownerKey);
  const title = clampString(input.title, 120);
  if (title.length < 3) throw new InnovationError('Milestone title must be at least 3 characters.', 400);
  checkTextSafety(title, 'milestone title');
  const ms: InnovationMilestone = {
    id: crypto.randomUUID(),
    projectId,
    title,
    description: clampString(input.description, 400),
    targetDate: clampString(input.targetDate, 40),
    completed: false,
    createdAt: new Date().toISOString(),
  };
  await store.setMilestone(ms);
  return { milestone: ms };
}

export async function toggleProjectMilestone(ownerKey: string, projectId: string, milestoneId: string) {
  const store = getStore();
  const { project } = await requireMember(projectId, ownerKey);
  const ms = await store.getMilestone(milestoneId);
  if (!ms || ms.projectId !== projectId) throw new InnovationError('Milestone not found.', 404);
  ms.completed = !ms.completed;
  ms.completedAt = ms.completed ? new Date().toISOString() : undefined;
  await store.setMilestone(ms);

  // Recalculate project progress from milestones
  const allMs = await store.listMilestones(projectId);
  if (allMs.length > 0) {
    const done = allMs.filter((m) => m.completed).length;
    project.progressPercent = Math.round((done / allMs.length) * 100);
    project.updatedAt = new Date().toISOString();
    await store.setProject(project);
  }
  return { milestone: ms, progressPercent: project.progressPercent };
}

export async function addProjectFeedback(
  ownerKey: string,
  projectId: string,
  input: { content?: string; kind?: 'feedback' | 'discussion' | 'question'; parentId?: string }
) {
  const store = getStore();
  const project = await store.getProject(projectId);
  if (!project || project.moderationStatus === 'removed') throw new InnovationError('Project not found.', 404);
  const profile = await getOrCreateCommunityProfile(ownerKey);

  const content = clampString(input.content, 1000);
  if (content.length < 3) throw new InnovationError('Feedback must be at least 3 characters.', 400);
  checkTextSafety(content, 'feedback');

  const fb: InnovationFeedback = {
    id: crypto.randomUUID(),
    projectId,
    authorKey: ownerKey,
    authorAlias: profile.pseudonymousAlias,
    kind: input.kind && ['feedback', 'discussion', 'question'].includes(input.kind) ? input.kind : 'feedback',
    content,
    ...(input.parentId ? { parentId: clampString(input.parentId, 80) } : {}),
    moderationStatus: 'approved',
    appreciations: 0,
    appreciatedBy: [],
    createdAt: new Date().toISOString(),
  };
  await store.setFeedback(fb);
  project.feedbackCount = (project.feedbackCount ?? 0) + 1;
  await store.setProject(project);

  const { authorKey: _ak, appreciatedBy: _ab, ...safe } = fb;
  return { feedback: { ...safe, isOwner: true, hasAppreciated: false } };
}

export async function reportInnovationContent(
  ownerKey: string,
  input: { targetType?: 'project' | 'feedback' | 'member'; targetId?: string; reason?: string }
) {
  const store = getStore();
  const targetId = clampString(input.targetId, 120);
  const reason = clampString(input.reason, 400);
  if (!targetId || reason.length < 5) {
    throw new InnovationError('Target ID and a clear reason (min 5 chars) are required.', 400);
  }
  const report: InnovationReport = {
    id: crypto.randomUUID(),
    reporterKey: ownerKey,
    targetType: input.targetType && ['project', 'feedback', 'member'].includes(input.targetType) ? input.targetType : 'project',
    targetId,
    reason,
    status: 'pending',
    moderatorNote: '',
    createdAt: new Date().toISOString(),
  };
  await store.setReport(report);
  return { reportId: report.id, status: report.status };
}

export async function registerProjectUpload(
  ownerKey: string,
  projectId: string,
  input: { fileName?: string; mimeType?: string; sizeBytes?: number; storageUrl?: string }
) {
  const store = getStore();
  await requireMember(projectId, ownerKey);
  const fileName = clampString(input.fileName, 140);
  const mimeType = clampString(input.mimeType, 80).toLowerCase();
  const sizeBytes = Number(input.sizeBytes ?? 0);
  const storageUrl = clampString(input.storageUrl, 2_800_000);

  validateUploadMetadata(fileName, mimeType, sizeBytes, storageUrl);

  const rec: InnovationUploadRecord = {
    id: crypto.randomUUID(),
    projectId,
    ownerKey,
    fileName,
    mimeType,
    sizeBytes,
    storageUrl: storageUrl ? validateSafeUrl(storageUrl, 'Upload URL', mimeType.startsWith('image/')) : '',
    sha256: crypto.createHash('sha256').update(`${projectId}:${fileName}:${sizeBytes}:${Date.now()}`).digest('hex'),
    validated: true,
    createdAt: new Date().toISOString(),
  };
  await store.setUpload(rec);
  const { ownerKey: _ok, ...safe } = rec;
  return { upload: safe };
}

// ---------------------------------------------------------------------------
// Forge Mode & Existing Module Integration
// ---------------------------------------------------------------------------

export async function importProjectFromModule(
  ownerKey: string,
  input: {
    sourceModule: Exclude<InnovationSourceModule, 'manual'>;
    sourceRefId?: string;
    title?: string;
    description?: string;
    category?: string;
    technologies?: string[];
    sourceCode?: string;
    sourceLanguage?: string;
    learningObjectives?: string;
  }
) {
  const allowed: InnovationSourceModule[] = [
    'forge_mode',
    'coding_lab',
    'robotics_lab',
    'sharingan_ai',
    'mosabi',
    'shinobi_missions',
    'kamui_library',
  ];
  if (!allowed.includes(input.sourceModule)) {
    throw new InnovationError('Unsupported source module for import.', 400);
  }
  const defaultCategory: Record<string, InnovationCategory> = {
    forge_mode: 'app_development',
    coding_lab: 'python_programming',
    robotics_lab: 'robotics',
    sharingan_ai: 'research',
    mosabi: 'mathematics',
    shinobi_missions: 'creative_innovations',
    kamui_library: 'research',
  };
  return createInnovationProject(ownerKey, {
    title: input.title || `Imported ${input.sourceModule.replace(/_/g, ' ')} project`,
    description: input.description || `Project imported from ${input.sourceModule.replace(/_/g, ' ')} into the Akatsuki Innovation Hub.`,
    category: input.category || defaultCategory[input.sourceModule] || 'research',
    technologies: input.technologies,
    sourceCode: input.sourceCode,
    sourceLanguage: input.sourceLanguage,
    learningObjectives: input.learningObjectives,
    sourceModule: input.sourceModule,
    sourceRefId: input.sourceRefId,
    status: 'draft',
  });
}

// ---------------------------------------------------------------------------
// Innovation Challenges & Submissions
// ---------------------------------------------------------------------------

export async function listInnovationChallenges() {
  return getStore().listChallenges();
}

export async function submitToChallenge(
  ownerKey: string,
  challengeId: string,
  input: { projectId?: string; summary?: string; demoUrl?: string }
) {
  const store = getStore();
  const challenge = await store.getChallenge(challengeId);
  if (!challenge) throw new InnovationError('Challenge not found.', 404);
  if (new Date(challenge.deadline).getTime() < Date.now()) {
    throw new InnovationError('This challenge deadline has passed.', 400);
  }

  const projectId = clampString(input.projectId, 120);
  const project = await store.getProject(projectId);
  if (!project || project.moderationStatus === 'removed') {
    throw new InnovationError('Please select a valid project to submit.', 404);
  }
  if (project.authorKey !== ownerKey) {
    throw new InnovationError('You can only submit your own project to a challenge.', 403);
  }

  const existing = await store.listSubmissions(challengeId, ownerKey);
  if (existing.length > 0) {
    throw new InnovationError('You have already submitted to this challenge.', 409);
  }

  const summary = clampString(input.summary, 600) || project.description.slice(0, 300);
  checkTextSafety(summary, 'submission summary');
  const demoUrl = validateSafeUrl(clampString(input.demoUrl, 500) || project.demoVideoUrl, 'Demo URL', false);
  const profile = await getOrCreateCommunityProfile(ownerKey);

  // Transparent rubric baseline score placeholder (pending mentor/peer review)
  const scoreBreakdown: Record<string, number> = {};
  let maxScore = 0;
  for (const c of challenge.scoringCriteria) {
    scoreBreakdown[c.label] = 0;
    maxScore += c.maxPoints;
  }

  const sub: InnovationSubmission = {
    id: crypto.randomUUID(),
    challengeId,
    projectId: project.id,
    projectTitle: project.title,
    ownerKey,
    alias: profile.pseudonymousAlias,
    summary,
    demoUrl,
    scoreBreakdown,
    totalScore: 0,
    maxScore,
    status: 'submitted',
    createdAt: new Date().toISOString(),
  };
  await store.setSubmission(sub);
  challenge.submissionCount = (challenge.submissionCount ?? 0) + 1;
  await store.setChallenge(challenge);

  await grantBadgeIfMissing(ownerKey, profile.pseudonymousAlias, 'challenge_challenger', 'Challenge Challenger', `Submitted a project to "${challenge.title}".`, 'certificate', project.id);
  void awardProgressionEvent(ownerKey, {
    idempotencyKey: `innovation-challenge:${sub.id}`,
    sourceModule: 'akatsuki-community',
    activityType: 'innovation_challenge_submitted',
    xpAmount: Math.min(100, Math.round(challenge.xpReward * 0.4)),
    description: `Submitted to challenge: ${challenge.title}`,
  }).catch(() => undefined);

  const { ownerKey: _ok, ...safe } = sub;
  return { submission: safe };
}

export async function getMyAchievements(ownerKey: string) {
  const achievements = await getStore().listAchievements(ownerKey);
  return {
    achievements: achievements.map(({ ownerKey: _ok, ...rest }) => rest),
    disclaimer: IN_APP_CERTIFICATE_DISCLAIMER,
  };
}

// ---------------------------------------------------------------------------
// AI Innovation Mentor (reuses existing Gemini provider)
// ---------------------------------------------------------------------------

const MENTOR_INSTRUCTIONS: Record<InnovationMentorMode, string> = {
  generate_ideas: 'Generate 3 original, practical student innovation project ideas with problem statement, solution, and expected learning outcome.',
  evaluate_feasibility: 'Evaluate the technical feasibility, time estimate, key risks, and safe mitigations for this student project.',
  suggest_technologies: 'Recommend suitable, beginner-accessible, free/open-source technologies, frameworks, and libraries for this project.',
  recommend_materials: 'List required hardware/software components and low-cost student-friendly materials with safety reminders.',
  development_roadmap: 'Create a clear week-by-week development roadmap with concrete milestones.',
  explain_steps: 'Explain the implementation steps clearly in logical order with examples.',
  debug_assist: 'Help analyze and debug the described issue or code snippet safely without executing it.',
  suggest_improvements: 'Suggest 4 high-impact improvements for usability, reliability, accessibility, or learning value.',
  presentation_outline: 'Generate a concise 6-slide student presentation outline.',
  prepare_documentation: 'Draft a structured README / project documentation template tailored to this project.',
  viva_questions: 'Generate 6 likely viva / judge review questions with concise study hints.',
};

export async function askInnovationMentor(
  ownerKey: string,
  input: {
    mode?: InnovationMentorMode;
    level?: InnovationSkillLevel;
    category?: string;
    prompt?: string;
    projectContext?: string;
  }
) {
  const mode: InnovationMentorMode =
    input.mode && input.mode in MENTOR_INSTRUCTIONS ? input.mode : 'generate_ideas';
  const level: InnovationSkillLevel =
    input.level && ['beginner', 'intermediate', 'advanced'].includes(input.level) ? input.level : 'beginner';
  const prompt = clampString(input.prompt, 2000);
  if (prompt.length < 5) {
    throw new InnovationError('Please describe your project or question (at least 5 characters).', 400);
  }
  checkTextSafety(prompt, 'mentor prompt');
  checkSourceCodeSecrets(prompt);

  const categoryLabel =
    input.category && input.category in INNOVATION_CATEGORY_LABELS
      ? INNOVATION_CATEGORY_LABELS[input.category as InnovationCategory]
      : 'General Innovation';

  const message = [
    `[OBITO AI — Akatsuki Innovation Mentor | Level: ${level.toUpperCase()} | Category: ${categoryLabel}]`,
    MENTOR_INSTRUCTIONS[mode],
    input.projectContext ? `Project context: ${clampString(input.projectContext, 800)}` : '',
    `Student request: ${prompt}`,
    'Keep guidance educational, safe, original, and never include real secrets or credentials.',
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const aiText = await generateAiResponse({
      message,
      mode: 'step_by_step',
      language: 'English',
      subject: categoryLabel,
    });
    const profile = await getOrCreateCommunityProfile(ownerKey);
    await grantBadgeIfMissing(ownerKey, profile.pseudonymousAlias, 'mentor_explorer', 'Mentor Explorer', 'Collaborated with the Obito AI Innovation Mentor.');
    return {
      mode,
      level,
      isAiGenerated: true,
      aiNotice: AI_MENTOR_NOTICE,
      provider: 'gemini',
      model: 'gemini-2.5-flash',
      response: aiText,
    };
  } catch (err) {
    if (err instanceof AiProviderError) {
      throw new InnovationError(err.message, 503);
    }
    throw new InnovationError('AI Innovation Mentor is temporarily unavailable.', 503);
  }
}
