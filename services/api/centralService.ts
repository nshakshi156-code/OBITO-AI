import { apiRequest } from './client';

export interface CentralAuditReport {
  infrastructure: {
    databaseConnected: boolean;
    databaseError: string | null;
    aiProviderConfigured: boolean;
    aiProvider: string;
    smtpEmailConfigured: boolean;
  };
  modules: {
    module: string;
    status: string;
    persistence: string;
    notes: string;
  }[];
}

export interface CentralDashboardSummary {
  rank: {
    totalXp: number;
    coins: number;
    level: number;
    rankName: string;
    streak: number;
  };
  unreadNotifications: number;
  missions: { total: number; completed: number };
  quest: { lessonsCompleted: number; totalNodes: number };
  arcadeBadges: number;
  overallProgressPercent: number;
}

export const centralService = {
  getAudit: (): Promise<CentralAuditReport> => apiRequest('/central/audit'),
  getDashboardSummary: (): Promise<CentralDashboardSummary> =>
    apiRequest('/central/dashboard-summary'),
  recommendationToMission: (payload: {
    title: string;
    subject?: string;
    topic?: string;
    description?: string;
  }) =>
    apiRequest('/central/recommendations-to-mission', {
      method: 'POST',
      body: payload,
    }),
};
