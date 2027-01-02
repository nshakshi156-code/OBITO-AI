import { Request, Response } from 'express';

import {
  addProjectFeedback,
  addProjectMilestone,
  addProjectTask,
  appreciateInnovationProject,
  askInnovationMentor,
  createInnovationProject,
  deleteInnovationProject,
  getInnovationHubOverview,
  getInnovationProjectDetail,
  getMyAchievements,
  importProjectFromModule,
  InnovationError,
  inviteProjectMember,
  listInnovationChallenges,
  registerProjectUpload,
  reportInnovationContent,
  respondProjectInvitation,
  submitToChallenge,
  toggleProjectMilestone,
  toggleSaveInnovationProject,
  updateInnovationProject,
  updateProjectTask,
} from '../services/innovationHubService';

function getOwnerKey(req: Request): string {
  const authReq = req as Request & { authUser?: { uid?: string } };
  if (authReq.authUser?.uid) return authReq.authUser.uid;
  const header = req.headers['x-shinobi-client'];
  if (typeof header === 'string' && header.trim()) return header.trim().slice(0, 128);
  return 'anonymous-student';
}

function handleError(res: Response, err: unknown): void {
  if (err instanceof InnovationError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  const msg = err instanceof Error ? err.message : 'Innovation Hub request failed.';
  res.status(500).json({ error: msg });
}

export async function getOverviewHandler(req: Request, res: Response): Promise<void> {
  try {
    const ownerKey = getOwnerKey(req);
    const data = await getInnovationHubOverview(ownerKey, {
      tab: typeof req.query.tab === 'string' ? (req.query.tab as 'discover' | 'featured' | 'trending' | 'recent' | 'saved' | 'mine') : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      query: typeof req.query.query === 'string' ? req.query.query : undefined,
      limit: typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined,
      cursor: typeof req.query.cursor === 'string' ? req.query.cursor : undefined,
    });
    res.json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function createProjectHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await createInnovationProject(getOwnerKey(req), req.body ?? {});
    res.status(201).json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function getProjectDetailHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await getInnovationProjectDetail(getOwnerKey(req), String(req.params.id));
    res.json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function updateProjectHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await updateInnovationProject(getOwnerKey(req), String(req.params.id), req.body ?? {});
    res.json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function deleteProjectHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await deleteInnovationProject(getOwnerKey(req), String(req.params.id));
    res.json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function appreciateProjectHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await appreciateInnovationProject(getOwnerKey(req), String(req.params.id));
    res.json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function toggleSaveProjectHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await toggleSaveInnovationProject(getOwnerKey(req), String(req.params.id));
    res.json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function inviteMemberHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await inviteProjectMember(getOwnerKey(req), String(req.params.id), req.body ?? {});
    res.status(201).json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function respondInvitationHandler(req: Request, res: Response): Promise<void> {
  try {
    const accept = Boolean(req.body?.accept);
    const data = await respondProjectInvitation(getOwnerKey(req), String(req.params.id), accept);
    res.json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function addTaskHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await addProjectTask(getOwnerKey(req), String(req.params.id), req.body ?? {});
    res.status(201).json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function updateTaskHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await updateProjectTask(getOwnerKey(req), String(req.params.id), String(req.params.taskId), req.body ?? {});
    res.json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function addMilestoneHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await addProjectMilestone(getOwnerKey(req), String(req.params.id), req.body ?? {});
    res.status(201).json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function toggleMilestoneHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await toggleProjectMilestone(getOwnerKey(req), String(req.params.id), String(req.params.milestoneId));
    res.json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function addFeedbackHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await addProjectFeedback(getOwnerKey(req), String(req.params.id), req.body ?? {});
    res.status(201).json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function reportContentHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await reportInnovationContent(getOwnerKey(req), req.body ?? {});
    res.status(201).json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function registerUploadHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await registerProjectUpload(getOwnerKey(req), String(req.params.id), req.body ?? {});
    res.status(201).json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function importFromModuleHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await importProjectFromModule(getOwnerKey(req), req.body ?? {});
    res.status(201).json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function listChallengesHandler(_req: Request, res: Response): Promise<void> {
  try {
    const challenges = await listInnovationChallenges();
    res.json({ challenges });
  } catch (err) {
    handleError(res, err);
  }
}

export async function submitToChallengeHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await submitToChallenge(getOwnerKey(req), String(req.params.id), req.body ?? {});
    res.status(201).json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function getAchievementsHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await getMyAchievements(getOwnerKey(req));
    res.json(data);
  } catch (err) {
    handleError(res, err);
  }
}

export async function askMentorHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await askInnovationMentor(getOwnerKey(req), req.body ?? {});
    res.json(data);
  } catch (err) {
    handleError(res, err);
  }
}
