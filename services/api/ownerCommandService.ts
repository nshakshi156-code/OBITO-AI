import { apiRequest } from '@/services/api/client';

export interface CommandAgentSummary {
  id: string;
  name: string;
  description: string;
  implemented: boolean;
  operational: boolean;
  health: string;
  activity: string;
}

export interface CommandCentreOverview {
  generatedAt: string;
  agents: CommandAgentSummary[];
  hokage: Record<string, unknown>;
  grok: Record<string, unknown>;
  workflow: {
    totalIncidents: number;
    activeIncidents: number;
    blockedIncidents: number;
    pendingApprovals: number;
    verifiedIncidents: number;
    rolledBackIncidents: number;
    agentsOperational: number;
    totalAgents: number;
  };
  security: {
    totalFindings: number;
    criticalCount: number;
    highCount: number;
    mediumCount: number;
  };
  performance: {
    totalRecordedRequests: number;
    avgLatencyMs: number;
    maxLatencyMs: number;
    errorRatePercent: number;
  };
  firebase: {
    overallStatus: string;
    services: Record<string, string>;
  };
  backend: {
    services: Record<string, string>;
    lastSuccessfulCheckAt: string | null;
  };
  ui: {
    trackedModules: number;
    totalFindings: number;
    liveDeviceRenderingAvailable: boolean;
  };
  build: {
    totalFailures: number;
    totalInspections: number;
    localAndroidSdkAvailable: boolean;
  };
  incidents: Array<{
    incidentId: string;
    category: string;
    severity: string;
    riskLevel: string;
    state: string;
    affectedModule: string;
    summary: string;
    source: string;
    lastDetectedAt: string;
  }>;
  approvals: Array<{
    approvalId: string;
    incidentId: string;
    riskLevel: string;
    patchSummary: string;
    status: string;
    securityReview: string;
    rollbackPlan: string;
  }>;
  securityFindings: Array<{
    findingId: string;
    severity: string;
    category: string;
    affectedComponent: string;
    evidence: string;
    verificationStatus: string;
  }>;
  performanceAnomalies: Array<{
    anomalyId: string;
    type: string;
    severity: string;
    component: string;
    summary: string;
    frequency: number;
  }>;
  uiFindings: Array<{
    findingId: string;
    module: string;
    severity: string;
    category: string;
    summary: string;
  }>;
  buildFailures: Array<{
    failureId: string;
    category: string;
    severity: string;
    summary: string;
  }>;
  auditLog: Array<{
    eventId: string;
    action: string;
    route: string;
    timestampIso: string;
    reason?: string;
  }>;
  settings: {
    autonomyLevel: string;
    monitoringIntervalMs: number;
    alertsEnabled: boolean;
    requireApprovalForSensitive: boolean;
  };
}

export const ownerCommandService = {
  getOverview: () =>
    apiRequest<CommandCentreOverview>('/owner/command-centre/overview', {
      method: 'GET',
    }),

  decideApproval: (
    approvalId: string,
    decision: 'APPROVE' | 'REJECT' | 'REQUEST_CHANGES',
    note?: string
  ) =>
    apiRequest('/owner/repairs/approvals/' + encodeURIComponent(approvalId), {
      method: 'POST',
      body: { decision, note },
    }),

  updateSettings: (payload: {
    autonomyLevel?: string;
    monitoringIntervalMs?: number;
    alertsEnabled?: boolean;
  }) =>
    apiRequest<{ settings: CommandCentreOverview['settings'] }>('/owner/command-centre/settings', {
      method: 'PUT',
      body: payload,
    }),
};
