import { apiRequest } from './client';

export type InnovationCategory =
  | 'artificial_intelligence'
  | 'app_development'
  | 'web_development'
  | 'python_programming'
  | 'robotics'
  | 'electronics'
  | 'iot'
  | 'science_experiments'
  | 'engineering'
  | 'mathematics'
  | 'research'
  | 'creative_innovations'
  | 'environmental_solutions';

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

export interface InnovationCategoryItem {
  id: InnovationCategory;
  label: string;
}

export interface InnovationProject {
  id: string;
  authorAlias: string;
  title: string;
  description: string;
  problemStatement: string;
  proposedSolution: string;
  category: InnovationCategory;
  categoryLabel: string;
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
  copyrightAcknowledged: boolean;
  featured: boolean;
  appreciations: number;
  savedCount: number;
  feedbackCount: number;
  version: number;
  isOwner: boolean;
  hasAppreciated: boolean;
  isSaved: boolean;
  myRole: InnovationMemberRole | null;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
}

export interface InnovationMember {
  id: string;
  projectId: string;
  alias: string;
  role: InnovationMemberRole;
  status: 'pending' | 'active' | 'declined';
  contributions: number;
  joinedAt: string;
  isMe?: boolean;
}

export interface InnovationInvitation {
  id: string;
  projectId: string;
  projectTitle: string;
  inviterAlias: string;
  inviteeAlias: string;
  role: Exclude<InnovationMemberRole, 'owner'>;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export interface InnovationTask {
  id: string;
  projectId: string;
  title: string;
  description: string;
  assigneeAlias: string;
  status: 'todo' | 'in_progress' | 'done';
  priority: 'low' | 'medium' | 'high';
  dueDate: string;
  createdAt: string;
}

export interface InnovationMilestone {
  id: string;
  projectId: string;
  title: string;
  description: string;
  targetDate: string;
  completed: boolean;
  completedAt?: string;
}

export interface InnovationVersion {
  id: string;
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
  authorAlias: string;
  kind: 'feedback' | 'discussion' | 'question';
  content: string;
  parentId?: string;
  appreciations: number;
  isOwner: boolean;
  hasAppreciated: boolean;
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
}

export interface InnovationAchievement {
  id: string;
  alias: string;
  badgeId: string;
  title: string;
  description: string;
  kind: 'badge' | 'certificate';
  projectId?: string;
  disclaimer: string;
  issuedAt: string;
}

export interface InnovationHubOverview {
  categories: InnovationCategoryItem[];
  projects: InnovationProject[];
  challenges: InnovationChallenge[];
  achievements: InnovationAchievement[];
  invitations: InnovationInvitation[];
  certificateDisclaimer: string;
  nextCursor: string | null;
}

export interface InnovationProjectDetail {
  project: InnovationProject;
  members: InnovationMember[];
  tasks: InnovationTask[];
  milestones: InnovationMilestone[];
  versions: InnovationVersion[];
  feedback: InnovationFeedback[];
  uploads: { id: string; fileName: string; mimeType: string; sizeBytes: number; storageUrl: string; createdAt: string }[];
  safetyNote: string;
}

export const innovationHubService = {
  getOverview(params?: { tab?: 'discover' | 'featured' | 'trending' | 'recent' | 'saved' | 'mine'; category?: string; status?: string; query?: string }) {
    const qs = new URLSearchParams();
    if (params?.tab) qs.set('tab', params.tab);
    if (params?.category && params.category !== 'all') qs.set('category', params.category);
    if (params?.status && params.status !== 'all') qs.set('status', params.status);
    if (params?.query?.trim()) qs.set('query', params.query.trim());
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<InnovationHubOverview>(`/akatsuki/innovation/overview${suffix}`);
  },

  createProject(payload: {
    title: string;
    description: string;
    problemStatement?: string;
    proposedSolution?: string;
    category: InnovationCategory;
    technologies?: string[];
    requiredMaterials?: string[];
    sourceCode?: string;
    sourceLanguage?: string;
    images?: string[];
    demoVideoUrl?: string;
    documentation?: string;
    learningObjectives?: string;
    status?: InnovationProjectStatus;
    isTeam?: boolean;
    copyrightAcknowledged?: boolean;
  }) {
    return apiRequest<{ project: InnovationProject }>('/akatsuki/innovation/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  importFromModule(payload: {
    sourceModule: Exclude<InnovationSourceModule, 'manual'>;
    title: string;
    description: string;
    category?: InnovationCategory;
  }) {
    return apiRequest<{ project: InnovationProject }>('/akatsuki/innovation/projects/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getProjectDetail(projectId: string) {
    return apiRequest<InnovationProjectDetail>(`/akatsuki/innovation/projects/${encodeURIComponent(projectId)}`);
  },

  updateProject(projectId: string, patch: Partial<{ status: InnovationProjectStatus; progressPercent: number; versionSummary: string; title: string; description: string; documentation: string; sourceCode: string }>) {
    return apiRequest<{ project: InnovationProject }>(`/akatsuki/innovation/projects/${encodeURIComponent(projectId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  deleteProject(projectId: string) {
    return apiRequest<{ deleted: boolean }>(`/akatsuki/innovation/projects/${encodeURIComponent(projectId)}`, {
      method: 'DELETE',
    });
  },

  appreciateProject(projectId: string) {
    return apiRequest<{ project: InnovationProject }>(`/akatsuki/innovation/projects/${encodeURIComponent(projectId)}/appreciate`, {
      method: 'POST',
    });
  },

  toggleSaveProject(projectId: string) {
    return apiRequest<{ saved: boolean; savedCount: number }>(`/akatsuki/innovation/projects/${encodeURIComponent(projectId)}/save`, {
      method: 'POST',
    });
  },

  respondInvitation(invitationId: string, accept: boolean) {
    return apiRequest<{ status: string; projectId: string; role: string }>(`/akatsuki/innovation/invitations/${encodeURIComponent(invitationId)}/respond`, {
      method: 'POST',
      body: JSON.stringify({ accept }),
    });
  },

  addTask(projectId: string, payload: { title: string; description?: string; priority?: 'low' | 'medium' | 'high' }) {
    return apiRequest<{ task: InnovationTask }>(`/akatsuki/innovation/projects/${encodeURIComponent(projectId)}/tasks`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateTask(projectId: string, taskId: string, patch: { status: 'todo' | 'in_progress' | 'done' }) {
    return apiRequest<{ task: InnovationTask }>(`/akatsuki/innovation/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  addMilestone(projectId: string, payload: { title: string; description?: string }) {
    return apiRequest<{ milestone: InnovationMilestone }>(`/akatsuki/innovation/projects/${encodeURIComponent(projectId)}/milestones`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  toggleMilestone(projectId: string, milestoneId: string) {
    return apiRequest<{ milestone: InnovationMilestone; progressPercent: number }>(
      `/akatsuki/innovation/projects/${encodeURIComponent(projectId)}/milestones/${encodeURIComponent(milestoneId)}/toggle`,
      { method: 'POST' }
    );
  },

  addFeedback(projectId: string, payload: { content: string; kind?: 'feedback' | 'discussion' | 'question' }) {
    return apiRequest<{ feedback: InnovationFeedback }>(`/akatsuki/innovation/projects/${encodeURIComponent(projectId)}/feedback`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  reportContent(payload: { targetType: 'project' | 'feedback' | 'member'; targetId: string; reason: string }) {
    return apiRequest<{ reportId: string; status: string }>('/akatsuki/innovation/reports', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  submitToChallenge(challengeId: string, payload: { projectId: string; summary?: string; demoUrl?: string }) {
    return apiRequest<{ submission: { id: string; status: string; maxScore: number } }>(
      `/akatsuki/innovation/challenges/${encodeURIComponent(challengeId)}/submit`,
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },

  askMentor(payload: { mode: InnovationMentorMode; level: InnovationSkillLevel; category?: string; prompt: string; projectContext?: string }) {
    return apiRequest<{
      mode: InnovationMentorMode;
      level: InnovationSkillLevel;
      isAiGenerated: boolean;
      aiNotice: string;
      provider: string;
      model: string;
      response: string;
    }>('/akatsuki/innovation/ai-mentor', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
