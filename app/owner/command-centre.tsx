import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  ownerCommandService,
  type CommandCentreOverview,
} from '@/services/api/ownerCommandService';

type TabKey =
  | 'overview'
  | 'agents'
  | 'incidents'
  | 'approvals'
  | 'security'
  | 'performance'
  | 'infra'
  | 'ui_build'
  | 'settings'
  | 'audit';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'agents', label: 'Agents (11)' },
  { key: 'incidents', label: 'Incidents' },
  { key: 'approvals', label: 'Approvals' },
  { key: 'security', label: 'Security' },
  { key: 'performance', label: 'Performance' },
  { key: 'infra', label: 'Infra' },
  { key: 'ui_build', label: 'UI & Build' },
  { key: 'settings', label: 'Settings' },
  { key: 'audit', label: 'Audit' },
];

const AUTONOMY_LEVELS = [
  'LEVEL_0_MONITOR_ONLY',
  'LEVEL_1_INVESTIGATE',
  'LEVEL_2_PREPARE_REPAIRS',
  'LEVEL_3_VERIFIED_MAINTENANCE',
  'LEVEL_4_OWNER_CONTROLLED_DEPLOY',
];

function badgeColor(status: string): string {
  if (status === 'HEALTHY' || status === 'APPROVED' || status === 'VERIFIED') return '#16A34A';
  if (status === 'DEGRADED' || status === 'WAITING_FOR_APPROVAL' || status === 'PENDING') return '#D97706';
  if (status === 'CRITICAL' || status === 'HIGH' || status === 'FAILED' || status === 'BLOCKED') return '#DC2626';
  return '#6B7280';
}

export default function OwnerCommandCentreScreen() {
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [overview, setOverview] = useState<CommandCentreOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const requestIdRef = useRef(0);
  const mountedRef = useRef(false);

  const fetchOverview = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    try {
      const data = await Promise.resolve().then(() => ownerCommandService.getOverview());
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setOverview(data);
    } catch (err) {
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setOverview(null);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Access denied. Verified project owner authentication is required.'
      );
    } finally {
      if (mountedRef.current && requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  const loadOverview = useCallback(() => {
    setLoading(true);
    setErrorMsg(null);
    void fetchOverview();
  }, [fetchOverview]);

  useEffect(() => {
    mountedRef.current = true;
    const requestTimer = setTimeout(() => {
      void fetchOverview();
    }, 0);
    return () => {
      clearTimeout(requestTimer);
      mountedRef.current = false;
      requestIdRef.current += 1;
    };
  }, [fetchOverview]);

  const handleApproval = async (
    approvalId: string,
    decision: 'APPROVE' | 'REJECT' | 'REQUEST_CHANGES'
  ) => {
    try {
      await ownerCommandService.decideApproval(approvalId, decision, `Owner UI action: ${decision}`);
      await loadOverview();
    } catch (err) {
      Alert.alert('Approval Error', err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleSetAutonomy = async (level: string) => {
    try {
      await ownerCommandService.updateSettings({ autonomyLevel: level });
      await loadOverview();
    } catch (err) {
      Alert.alert('Settings Error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#EF4444" />
        <Text style={styles.muted}>Verifying owner authorization...</Text>
      </View>
    );
  }

  if (errorMsg || !overview) {
    return (
      <View style={styles.center}>
        <Text style={styles.deniedTitle}>RESTRICTED COMMAND CENTRE</Text>
        <Text style={styles.deniedBody}>
          {errorMsg || 'Access denied. Students and unauthorized sessions cannot enter.'}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retry owner authorization check"
          onPress={() => void loadOverview()}
          style={styles.primaryBtn}
        >
          <Text style={styles.primaryBtnText}>Retry Verification</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>SHINOBI AUTONOMOUS COMMAND</Text>
          <Text style={styles.title}>Private Owner Centre</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh command centre data"
          onPress={() => void loadOverview()}
          style={styles.refreshBtn}
        >
          <Text style={styles.refreshText}>Refresh</Text>
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabBar} contentContainerStyle={styles.tabBarContent}>
        {TABS.map((t) => {
          const active = t.key === activeTab;
          return (
            <Pressable
              key={t.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => setActiveTab(t.key)}
              style={[styles.tabChip, active && styles.tabChipActive]}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        {activeTab === 'overview' && (
          <View style={styles.grid}>
            <StatCard label="Operational Agents" value={`${overview.workflow.agentsOperational} / ${overview.workflow.totalAgents}`} />
            <StatCard label="Active Incidents" value={String(overview.workflow.activeIncidents)} />
            <StatCard label="Pending Approvals" value={String(overview.workflow.pendingApprovals)} />
            <StatCard label="Verified Repairs" value={String(overview.workflow.verifiedIncidents)} />
            <StatCard label="Security Critical" value={String(overview.security.criticalCount)} />
            <StatCard label="Avg API Latency" value={`${overview.performance.avgLatencyMs} ms`} />
            <StatCard label="Firebase Status" value={overview.firebase.overallStatus} />
            <StatCard label="Database Status" value={overview.backend.services.database ?? 'UNKNOWN'} />
          </View>
        )}

        {activeTab === 'agents' &&
          overview.agents.map((a) => (
            <View key={a.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>{a.name}</Text>
                <Text style={[styles.badge, { backgroundColor: badgeColor(a.health) }]}>{a.health}</Text>
              </View>
              <Text style={styles.cardSub}>{a.description}</Text>
              <Text style={styles.muted}>{a.activity}</Text>
            </View>
          ))}

        {activeTab === 'incidents' &&
          (overview.incidents.length === 0 ? (
            <Text style={styles.muted}>No incidents recorded.</Text>
          ) : (
            overview.incidents.map((inc) => (
              <View key={inc.incidentId} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>{inc.category}</Text>
                  <Text style={[styles.badge, { backgroundColor: badgeColor(inc.state) }]}>{inc.state}</Text>
                </View>
                <Text style={styles.cardSub}>{inc.summary}</Text>
                <Text style={styles.muted}>
                  {inc.incidentId} · {inc.riskLevel} · {inc.affectedModule}
                </Text>
              </View>
            ))
          ))}

        {activeTab === 'approvals' &&
          (overview.approvals.length === 0 ? (
            <Text style={styles.muted}>No owner approvals queued.</Text>
          ) : (
            overview.approvals.map((ap) => (
              <View key={ap.approvalId} style={styles.card}>
                <Text style={styles.cardTitle}>
                  {ap.approvalId} ({ap.status})
                </Text>
                <Text style={styles.cardSub}>{ap.patchSummary}</Text>
                <Text style={styles.muted}>Risk: {ap.riskLevel} · Rollback: {ap.rollbackPlan}</Text>
                {ap.status === 'PENDING' && (
                  <View style={styles.btnRow}>
                    <Pressable style={[styles.smallBtn, { backgroundColor: '#16A34A' }]} onPress={() => void handleApproval(ap.approvalId, 'APPROVE')}>
                      <Text style={styles.smallBtnText}>Approve</Text>
                    </Pressable>
                    <Pressable style={[styles.smallBtn, { backgroundColor: '#D97706' }]} onPress={() => void handleApproval(ap.approvalId, 'REQUEST_CHANGES')}>
                      <Text style={styles.smallBtnText}>Changes</Text>
                    </Pressable>
                    <Pressable style={[styles.smallBtn, { backgroundColor: '#DC2626' }]} onPress={() => void handleApproval(ap.approvalId, 'REJECT')}>
                      <Text style={styles.smallBtnText}>Reject</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            ))
          ))}

        {activeTab === 'security' &&
          (overview.securityFindings.length === 0 ? (
            <Text style={styles.muted}>No security findings recorded yet.</Text>
          ) : (
            overview.securityFindings.map((f) => (
              <View key={f.findingId} style={styles.card}>
                <Text style={styles.cardTitle}>{f.severity} · {f.category}</Text>
                <Text style={styles.cardSub}>{f.affectedComponent}</Text>
                <Text style={styles.muted}>{f.evidence}</Text>
              </View>
            ))
          ))}

        {activeTab === 'performance' && (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Backend API Metrics</Text>
              <Text style={styles.cardSub}>
                Requests: {overview.performance.totalRecordedRequests} · Avg: {overview.performance.avgLatencyMs}ms · Max: {overview.performance.maxLatencyMs}ms · 5xx: {overview.performance.errorRatePercent}%
              </Text>
            </View>
            {overview.performanceAnomalies.map((an) => (
              <View key={an.anomalyId} style={styles.card}>
                <Text style={styles.cardTitle}>{an.type} ({an.severity})</Text>
                <Text style={styles.cardSub}>{an.summary}</Text>
              </View>
            ))}
          </>
        )}

        {activeTab === 'infra' && (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Firebase Health</Text>
              {Object.entries(overview.firebase.services).map(([k, v]) => (
                <Text key={k} style={styles.cardSub}>{k}: {v}</Text>
              ))}
            </View>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Backend Services</Text>
              {Object.entries(overview.backend.services).map(([k, v]) => (
                <Text key={k} style={styles.cardSub}>{k}: {v}</Text>
              ))}
            </View>
          </>
        )}

        {activeTab === 'ui_build' && (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>UI Inspector ({overview.ui.trackedModules} modules)</Text>
              <Text style={styles.cardSub}>
                Findings: {overview.ui.totalFindings} · Live Device Render: {overview.ui.liveDeviceRenderingAvailable ? 'Available' : 'NOT TESTED'}
              </Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Build Master</Text>
              <Text style={styles.cardSub}>
                Failures: {overview.build.totalFailures} · Local Android SDK: {overview.build.localAndroidSdkAvailable ? 'Available' : 'Unavailable'}
              </Text>
            </View>
          </>
        )}

        {activeTab === 'settings' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Autonomy Level</Text>
            <Text style={styles.muted}>Mandatory approval for sensitive changes cannot be disabled.</Text>
            {AUTONOMY_LEVELS.map((lvl) => (
              <Pressable
                key={lvl}
                style={[styles.levelBtn, overview.settings.autonomyLevel === lvl && styles.levelBtnActive]}
                onPress={() => void handleSetAutonomy(lvl)}
              >
                <Text style={styles.levelBtnText}>{lvl}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {activeTab === 'audit' &&
          overview.auditLog.map((e) => (
            <View key={e.eventId} style={styles.card}>
              <Text style={styles.cardTitle}>{e.action}</Text>
              <Text style={styles.muted}>{e.route} · {e.timestampIso}</Text>
              {e.reason ? <Text style={styles.cardSub}>{e.reason}</Text> : null}
            </View>
          ))}
      </ScrollView>
    </View>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#07060C' },
  center: { flex: 1, backgroundColor: '#07060C', alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#2A1829' },
  eyebrow: { color: '#EF4444', fontSize: 11, fontWeight: '700', letterSpacing: 1.5 },
  title: { color: '#F9FAFB', fontSize: 22, fontWeight: '800' },
  refreshBtn: { minHeight: 48, paddingHorizontal: 16, borderRadius: 12, backgroundColor: '#1E1124', justifyContent: 'center' },
  refreshText: { color: '#F9FAFB', fontWeight: '700' },
  tabBar: { maxHeight: 58, borderBottomWidth: 1, borderBottomColor: '#1F1326' },
  tabBarContent: { paddingHorizontal: 12, gap: 8, alignItems: 'center' },
  tabChip: { minHeight: 44, paddingHorizontal: 14, borderRadius: 10, backgroundColor: '#140E1C', justifyContent: 'center' },
  tabChipActive: { backgroundColor: '#991B1B' },
  tabText: { color: '#9CA3AF', fontWeight: '600', fontSize: 13 },
  tabTextActive: { color: '#FFFFFF' },
  body: { flex: 1 },
  bodyContent: { padding: 16, gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: { width: '48%', backgroundColor: '#120C1A', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#2D1A35' },
  statValue: { color: '#F9FAFB', fontSize: 18, fontWeight: '800' },
  statLabel: { color: '#9CA3AF', fontSize: 12, marginTop: 4 },
  card: { backgroundColor: '#120C1A', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#2D1A35', gap: 6 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardTitle: { color: '#F9FAFB', fontSize: 15, fontWeight: '700', flexShrink: 1 },
  cardSub: { color: '#D1D5DB', fontSize: 13 },
  muted: { color: '#9CA3AF', fontSize: 12 },
  badge: { color: '#FFFFFF', fontSize: 10, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, overflow: 'hidden' },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  smallBtn: { minHeight: 48, flex: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  smallBtnText: { color: '#FFFFFF', fontWeight: '700' },
  levelBtn: { minHeight: 48, borderRadius: 10, paddingHorizontal: 12, justifyContent: 'center', backgroundColor: '#1E142B', marginTop: 6 },
  levelBtnActive: { borderWidth: 1, borderColor: '#EF4444', backgroundColor: '#3B0F1A' },
  levelBtnText: { color: '#F9FAFB', fontSize: 12, fontWeight: '700' },
  deniedTitle: { color: '#EF4444', fontSize: 20, fontWeight: '800', textAlign: 'center' },
  deniedBody: { color: '#D1D5DB', fontSize: 14, textAlign: 'center' },
  primaryBtn: { minHeight: 48, paddingHorizontal: 20, borderRadius: 12, backgroundColor: '#991B1B', justifyContent: 'center' },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700' },
});
