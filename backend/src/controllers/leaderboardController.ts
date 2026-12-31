import type { Response } from 'express';
import { z } from 'zod';

import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import {
  blockAlias,
  contributeToTeam,
  createTeam,
  getLeaderboardWorkspace,
  joinTeamByCode,
  LeaderboardCategory,
  leaveCompetition,
  reportContent,
  submitChallengeProgress,
  updatePrivacySettings,
} from '../services/leaderboardService';

function resolveOwnerKey(req: AuthenticatedRequest): string {
  return req.auth?.user.id ?? 'default';
}

const VALID_CATEGORIES = new Set<LeaderboardCategory>([
  'weekly_learning',
  'monthly_achievement',
  'subject_mastery',
  'quiz_performance',
  'coding_challenge',
  'robotics_challenge',
  'personal_improvement',
  'personal_best',
]);

const privacySchema = z.object({
  optedIn: z.boolean().optional(),
  leaderboardEnabled: z.boolean().optional(),
});

const challengeProgressSchema = z.object({
  eventId: z.string().min(3).max(120),
  increment: z.number().int().min(1).max(10).optional(),
});

const teamCreateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  groupMissionTitle: z.string().max(180).optional(),
});

const teamJoinSchema = z.object({
  inviteCode: z.string().trim().min(4).max(16),
});

const moderationSchema = z.object({
  targetAlias: z.string().min(2).max(60),
  reason: z.string().min(3).max(400).optional(),
});

export function getLeaderboardWorkspaceHandler(req: AuthenticatedRequest, res: Response): void {
  const rawCat = typeof req.query.category === 'string' ? req.query.category : 'weekly_learning';
  const category = VALID_CATEGORIES.has(rawCat as LeaderboardCategory)
    ? (rawCat as LeaderboardCategory)
    : 'weekly_learning';
  const rawPage = Number(req.query.page);
  const rawPageSize = Number(req.query.pageSize);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const pageSize = Number.isFinite(rawPageSize) && rawPageSize > 0 ? Math.floor(rawPageSize) : 10;
  res.json(getLeaderboardWorkspace(resolveOwnerKey(req), category, page, pageSize));
}

export function putPrivacyHandler(req: AuthenticatedRequest, res: Response): void {
  const parsed = privacySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Invalid privacy settings.' });
    return;
  }
  const privacy = updatePrivacySettings(resolveOwnerKey(req), parsed.data);
  res.json({ privacy });
}

export function postLeaveCompetitionHandler(req: AuthenticatedRequest, res: Response): void {
  const privacy = leaveCompetition(resolveOwnerKey(req));
  res.json({ privacy });
}

export function postBlockAliasHandler(req: AuthenticatedRequest, res: Response): void {
  const parsed = moderationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Valid targetAlias is required.' });
    return;
  }
  const blockedAliases = blockAlias(resolveOwnerKey(req), parsed.data.targetAlias);
  res.json({ blockedAliases });
}

export function postReportHandler(req: AuthenticatedRequest, res: Response): void {
  const parsed = moderationSchema.safeParse(req.body);
  if (!parsed.success || !parsed.data.reason) {
    res.status(400).json({ message: 'targetAlias and reason are required.' });
    return;
  }
  const report = reportContent(resolveOwnerKey(req), parsed.data.targetAlias, parsed.data.reason);
  res.status(201).json({ report });
}

export async function postChallengeProgressHandler(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const parsed = challengeProgressSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid eventId.' });
    return;
  }
  const result = await submitChallengeProgress(resolveOwnerKey(req), String(req.params.id), {
    eventId: parsed.data.eventId,
    increment: parsed.data.increment,
    authUserId: req.auth?.user.id,
  });
  if ('error' in result) {
    res.status(result.status).json({ message: result.error });
    return;
  }
  res.json(result);
}

export function postCreateTeamHandler(req: AuthenticatedRequest, res: Response): void {
  const parsed = teamCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid team name.' });
    return;
  }
  const team = createTeam(resolveOwnerKey(req), parsed.data.name, parsed.data.groupMissionTitle);
  res.status(201).json({ team });
}

export function postJoinTeamHandler(req: AuthenticatedRequest, res: Response): void {
  const parsed = teamJoinSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Valid invite code is required.' });
    return;
  }
  const result = joinTeamByCode(resolveOwnerKey(req), parsed.data.inviteCode);
  if ('error' in result) {
    res.status(result.status).json({ message: result.error });
    return;
  }
  res.json(result);
}

export function postContributeTeamHandler(req: AuthenticatedRequest, res: Response): void {
  const result = contributeToTeam(resolveOwnerKey(req), String(req.params.id));
  if ('error' in result) {
    res.status(result.status).json({ message: result.error });
    return;
  }
  res.json(result);
}
