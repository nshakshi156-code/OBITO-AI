import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';

import { KamuiCinematicBackground, LoadingAnimation } from '@/components/animations';
import { GlassCard, GlowingCard } from '@/components/cards';
import {
  CustomHeader,
  EmptyState,
  ErrorMessage,
  PrimaryButton,
  RichAiMessageText,
  ScreenContainer,
  SecondaryButton,
  SectionTitle,
} from '@/components/common';
import { BiologyLabView } from '@/components/labs/BiologyLabView';
import { ChemistryLabView } from '@/components/labs/ChemistryLabView';
import { CodingLabView } from '@/components/labs/CodingLabView';
import { ElectronicsLabView } from '@/components/labs/ElectronicsLabView';
import { KamuiLabHub } from '@/components/labs/KamuiLabHub';
import { KamuiVirtualAcademyStage } from '@/components/labs/KamuiVirtualAcademyStage';
import { MathematicsLabView } from '@/components/labs/MathematicsLabView';
import { SubjectInventoryBrowser } from '@/components/labs/SubjectInventoryBrowser';
import { PhysicsLabView } from '@/components/labs/PhysicsLabView';
import { RoboticsLabView } from '@/components/labs/RoboticsLabView';
import { VirtualLabWorkbench } from '@/components/labs/VirtualLabWorkbench';
import { THEME } from '@/constants/theme';
import {
  DifficultyLevel,
  LabProject,
  LabType,
  trainingGroundService,
  TrainingGroundWorkspace,
} from '@/services/api/trainingGroundService';

type CampusTab = 'academy' | 'mathematics' | 'inventory' | 'workbench' | 'hub' | LabType | 'projects' | 'ai_assistant';

const LAB_TABS: {
  id: CampusTab;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { id: 'academy', label: 'Virtual Academy', icon: 'cube-outline' },
  { id: 'physics', label: 'Physics', icon: 'planet-outline' },
  { id: 'chemistry', label: 'Chemistry', icon: 'flask-outline' },
  { id: 'biology', label: 'Biology', icon: 'leaf-outline' },
  { id: 'mathematics', label: 'Mathematics', icon: 'analytics-outline' },
  { id: 'electronics', label: 'Electronics', icon: 'hardware-chip-outline' },
  { id: 'robotics', label: 'Robotics', icon: 'construct-outline' },
  { id: 'coding', label: 'Coding', icon: 'code-slash-outline' },
  { id: 'inventory', label: 'Inventory (276)', icon: 'file-tray-full-outline' },
  { id: 'projects', label: 'My Experiments', icon: 'folder-open-outline' },
  { id: 'ai_assistant', label: 'AI Lab Assistant', icon: 'sparkles-outline' },
  { id: 'workbench', label: 'Workbench', icon: 'apps-outline' },
  { id: 'hub', label: 'Facility Map', icon: 'map-outline' },
];

export default function TrainingGroundScreen() {
  const [activeTab, setActiveTab] = useState<CampusTab>('academy');
  const [levelFilter, setLevelFilter] = useState<DifficultyLevel | 'all'>('all');
  const [workspace, setWorkspace] = useState<TrainingGroundWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [bannerText, setBannerText] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  // Grounded AI Lab Assistant context
  const [aiContext, setAiContext] = useState<{
    labType: LabType;
    experimentName: string;
    summary: string;
  }>({
    labType: 'physics',
    experimentName: 'Projectile Motion',
    summary: 'Ready to run experiment and analyze outputs.',
  });
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const loadWorkspace = useCallback(() => {
    setErrorText(null);
    return trainingGroundService
      .getWorkspace()
      .then((data) => {
        setWorkspace(data);
        setLoading(false);
      })
      .catch((err) => {
        setErrorText(err instanceof Error ? err.message : 'Unable to load Training Ground.');
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    let active = true;
    trainingGroundService
      .getWorkspace()
      .then((data) => {
        if (!active) return;
        setWorkspace(data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorText(err instanceof Error ? err.message : 'Unable to load Training Ground.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSaveProject = async (
    labType: LabType,
    experimentId: string,
    title: string,
    stateJson: Record<string, unknown>,
    resultsJson: Record<string, unknown>,
    reportText: string
  ) => {
    setErrorText(null);
    try {
      await trainingGroundService.saveProject({
        labType,
        title,
        subject: labType.charAt(0).toUpperCase() + labType.slice(1),
        difficultyLevel: levelFilter === 'all' ? 'intermediate' : levelFilter,
        experimentId,
        stateJson,
        resultsJson,
        reportText,
      });
      setBannerText(`Saved "${title}" to My Lab Projects.`);
      await loadWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to save lab project.');
    }
  };

  const handleDuplicate = async (id: string) => {
    try {
      await trainingGroundService.duplicateProject(id);
      await loadWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to duplicate project.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await trainingGroundService.deleteProject(id);
      await loadWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to delete project.');
    }
  };

  const handleExportProject = async (p: LabProject) => {
    await Share.share({
      message: `${p.title} (${p.labType.toUpperCase()} Lab)\n\nReport:\n${p.reportText}\n\nResults:\n${JSON.stringify(p.resultsJson, null, 2)}`,
    });
  };

  const handleAskAi = async () => {
    if (!aiQuestion.trim()) {
      setErrorText('Enter a question for the AI Lab Assistant.');
      return;
    }
    setAiLoading(true);
    setErrorText(null);
    try {
      const res = await trainingGroundService.askAiAssistant({
        labType: aiContext.labType,
        experimentName: aiContext.experimentName,
        workspaceSummary: aiContext.summary,
        question: aiQuestion.trim(),
      });
      setAiAnswer(res.answer);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'AI Lab Assistant failed.');
    } finally {
      setAiLoading(false);
    }
  };

  const supportedRuntimes = workspace?.supportedRuntimes ?? {
    python: true,
    javascript: true,
    html: true,
    css: true,
    c: false,
    cpp: false,
  };

  return (
    <ScreenContainer scrollable={false} padded={false}>
      <KamuiCinematicBackground atmosphere="lab" />
      <CustomHeader
        title="TRAINING GROUND"
        subtitle="Virtual Laboratory & Innovation Campus"
        showBackButton
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Campus Banner */}
        <GlowingCard style={styles.heroCard}>
          <Text style={styles.eyebrow}>SHINOBI INNOVATION CAMPUS • 6 VIRTUAL LABS</Text>
          <Text style={styles.heroTitle}>Experiment → Observe → Analyze → Save</Text>
          <View style={styles.levelRow}>
            {(['all', 'beginner', 'intermediate', 'advanced'] as const).map((lvl) => (
              <Pressable
                key={lvl}
                onPress={() => setLevelFilter(lvl)}
                style={[styles.lvlChip, levelFilter === lvl && styles.lvlChipActive]}
              >
                <Text style={styles.lvlText}>{lvl.toUpperCase()}</Text>
              </Pressable>
            ))}
          </View>
        </GlowingCard>

        {/* 6 Labs + Projects + AI Assistant Tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabStrip}>
          {LAB_TABS.map((t) => (
            <Pressable
              key={t.id}
              onPress={() => setActiveTab(t.id)}
              style={[styles.tabChip, activeTab === t.id && styles.tabChipActive]}
            >
              <Ionicons name={t.icon} size={14} color={THEME.colors.textPrimary} />
              <Text style={styles.tabChipText}>{t.label}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {bannerText ? (
          <GlassCard style={styles.bannerCard}>
            <Text style={styles.bannerText}>{bannerText}</Text>
            <Pressable onPress={() => setBannerText(null)}>
              <Ionicons name="close" size={16} color={THEME.colors.textMuted} />
            </Pressable>
          </GlassCard>
        ) : null}

        {errorText ? <ErrorMessage message={errorText} onRetry={() => void loadWorkspace()} /> : null}
        {loading && !workspace ? <LoadingAnimation label="Initializing Virtual Labs..." /> : null}

        {activeTab === 'academy' ? (
          <KamuiVirtualAcademyStage
            onEnterLab={(lab) => setActiveTab(lab)}
            onOpenAiAssistant={() => setActiveTab('ai_assistant')}
          />
        ) : null}

        {activeTab === 'inventory' ? (
          <SubjectInventoryBrowser
            initialSubject="all"
            onOpenLab={(subject) => setActiveTab(subject)}
          />
        ) : null}

        {activeTab === 'workbench' ? (
          <VirtualLabWorkbench
            onSaveReport={(labType, expId, title, state, res, report) =>
              void handleSaveProject(labType, expId, title, state, res, report)
            }
          />
        ) : null}

        {activeTab === 'hub' ? (
          <KamuiLabHub
            workspace={workspace}
            onEnterLab={(lab) => setActiveTab(lab)}
            onOpenProjects={() => setActiveTab('projects')}
            onOpenAiAssistant={() => setActiveTab('ai_assistant')}
          />
        ) : null}

        {activeTab === 'physics' ? (
          <PhysicsLabView
            levelFilter={levelFilter}
            onSaveReport={(expId, title, state, res, report) =>
              void handleSaveProject('physics', expId, title, state, res, report)
            }
            onUpdateAiContext={(name, summary) =>
              setAiContext({ labType: 'physics', experimentName: name, summary })
            }
          />
        ) : null}

        {activeTab === 'chemistry' ? (
          <ChemistryLabView
            onSaveReport={(expId, title, state, res, report) =>
              void handleSaveProject('chemistry', expId, title, state, res, report)
            }
            onUpdateAiContext={(name, summary) =>
              setAiContext({ labType: 'chemistry', experimentName: name, summary })
            }
          />
        ) : null}

        {activeTab === 'mathematics' ? (
          <MathematicsLabView />
        ) : null}

        {activeTab === 'biology' ? (
          <BiologyLabView
            onSaveReport={(expId, title, state, res, report) =>
              void handleSaveProject('biology', expId, title, state, res, report)
            }
            onUpdateAiContext={(name, summary) =>
              setAiContext({ labType: 'biology', experimentName: name, summary })
            }
          />
        ) : null}

        {activeTab === 'electronics' ? (
          <ElectronicsLabView
            onSaveReport={(expId, title, state, res, report) =>
              void handleSaveProject('electronics', expId, title, state, res, report)
            }
            onUpdateAiContext={(name, summary) =>
              setAiContext({ labType: 'electronics', experimentName: name, summary })
            }
          />
        ) : null}

        {activeTab === 'robotics' ? (
          <RoboticsLabView
            onSaveReport={(expId, title, state, res, report) =>
              void handleSaveProject('robotics', expId, title, state, res, report)
            }
            onUpdateAiContext={(name, summary) =>
              setAiContext({ labType: 'robotics', experimentName: name, summary })
            }
          />
        ) : null}

        {activeTab === 'coding' ? (
          <CodingLabView
            supportedRuntimes={supportedRuntimes}
            onSaveReport={(expId, title, state, res, report) =>
              void handleSaveProject('coding', expId, title, state, res, report)
            }
            onUpdateAiContext={(name, summary) =>
              setAiContext({ labType: 'coding', experimentName: name, summary })
            }
          />
        ) : null}

        {/* MY LAB PROJECTS */}
        {activeTab === 'projects' && workspace ? (
          <View style={{ gap: 12 }}>
            <SectionTitle
              title={`My Lab Projects (${workspace.projects.length})`}
              subtitle="Saved experiments, circuits, robots, and code projects"
            />
            {workspace.projects.length === 0 ? (
              <EmptyState
                title="No Saved Lab Projects Yet"
                description="Run any experiment, circuit, robot, or code project and tap Save to store it here."
              />
            ) : (
              workspace.projects.map((p) => (
                <GlassCard key={p.id} style={styles.projectCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.projType}>{p.labType.toUpperCase()} LAB</Text>
                    <Text style={styles.projDate}>
                      {new Date(p.updatedAt).toLocaleDateString()}
                    </Text>
                  </View>
                  <Text style={styles.projTitle}>{p.title}</Text>
                  <Text style={styles.projReport}>{p.reportText}</Text>
                  <View style={styles.projActions}>
                    <Pressable onPress={() => setActiveTab(p.labType)} style={styles.miniBtn}>
                      <Text style={styles.miniText}>Open Lab</Text>
                    </Pressable>
                    <Pressable onPress={() => void handleDuplicate(p.id)} style={styles.miniBtn}>
                      <Text style={styles.miniText}>Duplicate</Text>
                    </Pressable>
                    <Pressable onPress={() => void handleExportProject(p)} style={styles.miniBtn}>
                      <Text style={styles.miniText}>Export</Text>
                    </Pressable>
                    <Pressable onPress={() => void handleDelete(p.id)} style={styles.miniBtn}>
                      <Ionicons name="trash-outline" size={14} color={THEME.colors.error} />
                    </Pressable>
                  </View>
                </GlassCard>
              ))
            )}

            <SectionTitle title={`Recent Experiment Runs (${workspace.history.length})`} />
            {workspace.history.slice(0, 6).map((h) => (
              <GlassCard key={h.id} style={styles.historyCard}>
                <Text style={styles.projTitle}>
                  {h.labType.toUpperCase()} • {h.experimentId}
                </Text>
                <Text style={styles.projDate}>{new Date(h.ranAt).toLocaleTimeString()}</Text>
              </GlassCard>
            ))}
          </View>
        ) : null}

        {/* AI LAB ASSISTANT */}
        {activeTab === 'ai_assistant' ? (
          <GlassCard style={styles.projectCard}>
            <Text style={styles.eyebrow}>
              AI LAB ASSISTANT ({aiContext.labType.toUpperCase()} • {aiContext.experimentName})
            </Text>
            <Text style={styles.projReport}>Observed Output: {aiContext.summary}</Text>

            <TextInput
              value={aiQuestion}
              onChangeText={setAiQuestion}
              placeholder="Ask Sharingan AI to explain results, debug code, or analyze your circuit..."
              placeholderTextColor={THEME.colors.textMuted}
              multiline
              style={[styles.input, { minHeight: 72 }]}
            />

            {aiLoading ? (
              <LoadingAnimation label="Sharingan AI Analyzing Lab State..." />
            ) : (
              <PrimaryButton title="Analyze with AI Lab Assistant" onPress={() => void handleAskAi()} />
            )}

            {aiAnswer ? (
              <View style={styles.aiAnswerBox}>
                <RichAiMessageText content={aiAnswer} />
              </View>
            ) : null}

            <View style={styles.projActions}>
              <SecondaryButton
                title="Sharingan AI Tutor"
                onPress={() =>
                  router.push({
                    pathname: '/modules/sharingan-ai',
                    params: {
                      prompt: `Explain ${aiContext.experimentName} in ${aiContext.labType} lab: ${aiContext.summary}`,
                    },
                  })
                }
                style={{ flex: 1 }}
              />
              <SecondaryButton
                title="Obito Socrates"
                onPress={() =>
                  router.push({
                    pathname: '/modules/obito-socrates',
                    params: { topic: `${aiContext.labType}: ${aiContext.experimentName}` },
                  })
                }
                style={{ flex: 1 }}
              />
            </View>
          </GlassCard>
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: { padding: 16, gap: 14, paddingBottom: 40 },
  heroCard: { padding: 16, gap: 8 },
  eyebrow: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 11, letterSpacing: 1 },
  heroTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.lg },
  levelRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  lvlChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  lvlChipActive: { backgroundColor: THEME.colors.purpleMuted, borderColor: THEME.colors.purpleGlow },
  lvlText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
  tabStrip: { maxHeight: 42 },
  tabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 8,
  },
  tabChipActive: { backgroundColor: THEME.colors.crimsonMuted, borderColor: THEME.colors.crimsonGlow },
  tabChipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  bannerCard: {
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderColor: THEME.colors.success,
  },
  bannerText: { flex: 1, color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  projectCard: { padding: 14, gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  projType: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 11 },
  projDate: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 11 },
  projTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.sm },
  projReport: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs, lineHeight: 18 },
  projActions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 4 },
  miniBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  miniText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  historyCard: { padding: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  input: {
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: THEME.fontSizes.xs,
  },
  aiAnswerBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
  },
});
