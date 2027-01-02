import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Animated,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { GlassCard, GlowingCard } from '@/components/cards';
import {
  EmptyState,
  ErrorMessage,
  PrimaryButton,
  ProgressBar,
  RichAiMessageText,
  SecondaryButton,
  SectionTitle,
} from '@/components/common';
import { THEME } from '@/constants/theme';
import {
  innovationHubService,
  type InnovationCategory,
  type InnovationHubOverview,
  type InnovationMentorMode,
  type InnovationProject,
  type InnovationProjectDetail,
  type InnovationProjectStatus,
  type InnovationSkillLevel,
  type InnovationSourceModule,
} from '@/services/api/innovationHubService';

type HubSubTab = 'discover' | 'create' | 'challenges' | 'mentor' | 'badges';
type FeedTab = 'discover' | 'featured' | 'trending' | 'recent' | 'saved' | 'mine';

const MENTOR_MODES: { id: InnovationMentorMode; label: string }[] = [
  { id: 'generate_ideas', label: 'Ideas' },
  { id: 'evaluate_feasibility', label: 'Feasibility' },
  { id: 'suggest_technologies', label: 'Tech Stack' },
  { id: 'recommend_materials', label: 'Materials' },
  { id: 'development_roadmap', label: 'Roadmap' },
  { id: 'explain_steps', label: 'Steps' },
  { id: 'debug_assist', label: 'Debug' },
  { id: 'suggest_improvements', label: 'Improve' },
  { id: 'presentation_outline', label: 'Slides' },
  { id: 'prepare_documentation', label: 'Docs' },
  { id: 'viva_questions', label: 'Viva Qs' },
];

const MODULE_SHORTCUTS: { id: Exclude<InnovationSourceModule, 'manual'>; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'forge_mode', label: 'Forge Mode', icon: 'hammer-outline' },
  { id: 'coding_lab', label: 'Coding Lab', icon: 'code-slash-outline' },
  { id: 'robotics_lab', label: 'Robotics Lab', icon: 'hardware-chip-outline' },
  { id: 'sharingan_ai', label: 'Sharingan AI', icon: 'eye-outline' },
  { id: 'mosabi', label: 'MOSABI', icon: 'bulb-outline' },
  { id: 'shinobi_missions', label: 'Missions', icon: 'flag-outline' },
  { id: 'kamui_library', label: 'Kamui Library', icon: 'library-outline' },
];

export function InnovationHubTab() {
  const [subTab, setSubTab] = useState<HubSubTab>('discover');
  const [feedTab, setFeedTab] = useState<FeedTab>('discover');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [overview, setOverview] = useState<InnovationHubOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Subtle fade-in for low-end Android friendly animation
  const [fadeAnim] = useState(() => new Animated.Value(0.85));

  // Composer state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [problemStatement, setProblemStatement] = useState('');
  const [proposedSolution, setProposedSolution] = useState('');
  const [category, setCategory] = useState<InnovationCategory>('artificial_intelligence');
  const [techInput, setTechInput] = useState('');
  const [materialsInput, setMaterialsInput] = useState('');
  const [sourceCode, setSourceCode] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [demoVideoUrl, setDemoVideoUrl] = useState('');
  const [documentation, setDocumentation] = useState('');
  const [learningObjectives, setLearningObjectives] = useState('');
  const [status, setStatus] = useState<InnovationProjectStatus>('published');
  const [isTeam, setIsTeam] = useState(false);
  const [copyrightOk, setCopyrightOk] = useState(true);
  const [creating, setCreating] = useState(false);

  // Detail modal state
  const [selectedDetail, setSelectedDetail] = useState<InnovationProjectDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [newFeedback, setNewFeedback] = useState('');

  // AI Mentor state
  const [mentorMode, setMentorMode] = useState<InnovationMentorMode>('generate_ideas');
  const [mentorLevel, setMentorLevel] = useState<InnovationSkillLevel>('beginner');
  const [mentorPrompt, setMentorPrompt] = useState('');
  const [mentorLoading, setMentorLoading] = useState(false);
  const [mentorResult, setMentorResult] = useState<{ aiNotice: string; response: string; provider: string; model: string } | null>(null);

  // Challenge submission state
  const [submitProjectId, setSubmitProjectId] = useState('');

  const flash = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  const loadOverview = useCallback(async () => {
    try {
      setErrorText(null);
      const data = await innovationHubService.getOverview({
        tab: feedTab,
        category: categoryFilter,
        query: searchQuery,
      });
      setOverview(data);
      const firstMine = data.projects.find((p) => p.isOwner);
      if (firstMine && !submitProjectId) setSubmitProjectId(firstMine.id);
      Animated.timing(fadeAnim, { toValue: 1, duration: 220, useNativeDriver: true }).start();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to load Innovation Hub.');
    } finally {
      setLoading(false);
    }
  }, [feedTab, categoryFilter, searchQuery, fadeAnim, submitProjectId]);

  useEffect(() => {
    let active = true;
    const fetchInitial = async () => {
      try {
        const data = await innovationHubService.getOverview({
          tab: feedTab,
          category: categoryFilter,
          query: searchQuery,
        });
        if (!active) return;
        setErrorText(null);
        setOverview(data);
        const firstMine = data.projects.find((p) => p.isOwner);
        if (firstMine) setSubmitProjectId((prev) => prev || firstMine.id);
        Animated.timing(fadeAnim, { toValue: 1, duration: 220, useNativeDriver: true }).start();
      } catch (err) {
        if (!active) return;
        setErrorText(err instanceof Error ? err.message : 'Unable to load Innovation Hub.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void fetchInitial();
    return () => {
      active = false;
    };
  }, [feedTab, categoryFilter, searchQuery, fadeAnim]);

  const openDetail = async (project: InnovationProject) => {
    try {
      setDetailLoading(true);
      const detail = await innovationHubService.getProjectDetail(project.id);
      setSelectedDetail(detail);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Could not open project.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCreate = async () => {
    if (title.trim().length < 3 || description.trim().length < 10) {
      setErrorText('Enter a title (min 3 chars) and description (min 10 chars).');
      return;
    }
    try {
      setCreating(true);
      setErrorText(null);
      await innovationHubService.createProject({
        title: title.trim(),
        description: description.trim(),
        problemStatement: problemStatement.trim() || undefined,
        proposedSolution: proposedSolution.trim() || undefined,
        category,
        technologies: techInput.split(',').map((s) => s.trim()).filter(Boolean),
        requiredMaterials: materialsInput.split(',').map((s) => s.trim()).filter(Boolean),
        sourceCode: sourceCode.trim() || undefined,
        images: imageUrl.trim() ? [imageUrl.trim()] : [],
        demoVideoUrl: demoVideoUrl.trim() || undefined,
        documentation: documentation.trim() || undefined,
        learningObjectives: learningObjectives.trim() || undefined,
        status,
        isTeam,
        copyrightAcknowledged: copyrightOk,
      });
      setTitle('');
      setDescription('');
      setProblemStatement('');
      setProposedSolution('');
      setTechInput('');
      setMaterialsInput('');
      setSourceCode('');
      setImageUrl('');
      setDemoVideoUrl('');
      setDocumentation('');
      setLearningObjectives('');
      flash('Innovation project saved!');
      setSubTab('discover');
      await loadOverview();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Failed to create project.');
    } finally {
      setCreating(false);
    }
  };

  const handleImportModule = async (modId: Exclude<InnovationSourceModule, 'manual'>, label: string) => {
    try {
      const res = await innovationHubService.importFromModule({
        sourceModule: modId,
        title: `${label} Innovation Draft`,
        description: `Draft imported directly from ${label} into Akatsuki Innovation Hub. Add your solution, screenshots, and learning reflection before publishing.`,
      });
      flash(`Imported draft from ${label}!`);
      await loadOverview();
      await openDetail(res.project);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Import failed.');
    }
  };

  const handleAskMentor = async () => {
    if (mentorPrompt.trim().length < 5) {
      setErrorText('Describe your project idea or question first.');
      return;
    }
    try {
      setMentorLoading(true);
      setErrorText(null);
      const res = await innovationHubService.askMentor({
        mode: mentorMode,
        level: mentorLevel,
        category,
        prompt: mentorPrompt.trim(),
      });
      setMentorResult(res);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'AI Innovation Mentor unavailable.');
    } finally {
      setMentorLoading(false);
    }
  };

  const refreshSelectedDetail = async (projectId: string) => {
    const detail = await innovationHubService.getProjectDetail(projectId);
    setSelectedDetail(detail);
    await loadOverview();
  };

  return (
    <View style={styles.root}>
      {/* Sub-navigation bar */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.subTabRow}>
        {([
          { id: 'discover', label: 'Showcase', icon: 'rocket-outline' },
          { id: 'create', label: 'Create', icon: 'add-circle-outline' },
          { id: 'challenges', label: 'Challenges', icon: 'trophy-outline' },
          { id: 'mentor', label: 'AI Mentor', icon: 'sparkles-outline' },
          { id: 'badges', label: 'Badges', icon: 'ribbon-outline' },
        ] as const).map((item) => {
          const active = subTab === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => setSubTab(item.id)}
              style={[styles.subTabChip, active && styles.subTabChipActive]}>
              <Ionicons name={item.icon} size={15} color={active ? '#fff' : THEME.colors.textSecondary} />
              <Text style={[styles.subTabText, active && styles.subTabTextActive]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {toast ? (
        <View style={styles.toastBanner}>
          <Ionicons name="checkmark-circle" size={16} color="#fff" />
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}

      {errorText ? <ErrorMessage message={errorText} /> : null}

      {/* Pending collaboration invitations */}
      {overview && overview.invitations.length > 0 ? (
        <GlowingCard variant="crimson" style={styles.sectionCard}>
          <Text style={styles.cardHeading}>Team Invitations ({overview.invitations.length})</Text>
          {overview.invitations.map((inv) => (
            <View key={inv.id} style={styles.inviteRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{inv.projectTitle}</Text>
                <Text style={styles.metaText}>From {inv.inviterAlias} · Role: {inv.role}</Text>
              </View>
              <Pressable
                style={styles.acceptBtn}
                onPress={async () => {
                  await innovationHubService.respondInvitation(inv.id, true);
                  flash('Joined project team!');
                  await loadOverview();
                }}>
                <Text style={styles.btnSmallText}>Accept</Text>
              </Pressable>
              <Pressable
                style={styles.declineBtn}
                onPress={async () => {
                  await innovationHubService.respondInvitation(inv.id, false);
                  await loadOverview();
                }}>
                <Text style={styles.btnSmallText}>Decline</Text>
              </Pressable>
            </View>
          ))}
        </GlowingCard>
      ) : null}

      {/* DISCOVER / SHOWCASE */}
      {subTab === 'discover' ? (
        <Animated.View style={{ opacity: fadeAnim }}>
          <GlassCard style={styles.sectionCard}>
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search innovations, technologies, categories..."
              placeholderTextColor={THEME.colors.textMuted}
              style={styles.input}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {(['discover', 'featured', 'trending', 'recent', 'saved', 'mine'] as FeedTab[]).map((t) => (
                <Pressable
                  key={t}
                  onPress={() => setFeedTab(t)}
                  style={[styles.filterChip, feedTab === t && styles.filterChipActive]}>
                  <Text style={[styles.filterChipText, feedTab === t && styles.filterChipTextActive]}>
                    {t.toUpperCase()}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              <Pressable
                onPress={() => setCategoryFilter('all')}
                style={[styles.catChip, categoryFilter === 'all' && styles.catChipActive]}>
                <Text style={[styles.catChipText, categoryFilter === 'all' && styles.catChipTextActive]}>All 13</Text>
              </Pressable>
              {(overview?.categories ?? []).map((cat) => (
                <Pressable
                  key={cat.id}
                  onPress={() => setCategoryFilter(cat.id)}
                  style={[styles.catChip, categoryFilter === cat.id && styles.catChipActive]}>
                  <Text style={[styles.catChipText, categoryFilter === cat.id && styles.catChipTextActive]}>
                    {cat.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </GlassCard>

          {loading ? (
            <GlassCard style={styles.sectionCard}>
              <Text style={styles.metaText}>Loading Akatsuki Innovation Hub...</Text>
            </GlassCard>
          ) : !overview || overview.projects.length === 0 ? (
            <EmptyState
              title="No innovations yet"
              description="Be the first Shinobi to share an original project, prototype, or research breakthrough!"
              actionLabel="Create Innovation"
              onAction={() => setSubTab('create')}
            />
          ) : (
            overview.projects.map((proj) => (
              <GlowingCard key={proj.id} variant={proj.status === 'completed' ? 'purple' : 'crimson'} style={styles.projectCard}>
                {proj.images[0] ? (
                  <Image source={{ uri: proj.images[0] }} style={styles.coverImage} resizeMode="cover" />
                ) : null}
                <View style={styles.projectHeaderRow}>
                  <View style={styles.statusPill}>
                    <Text style={styles.statusPillText}>{proj.status.toUpperCase()}</Text>
                  </View>
                  <Text style={styles.categoryBadge}>{proj.categoryLabel}</Text>
                </View>
                <Text style={styles.projectTitle}>{proj.title}</Text>
                <Text style={styles.metaText}>By {proj.authorAlias} · v{proj.version}{proj.isTeam ? ' · Team' : ''}</Text>
                <Text style={styles.bodyText} numberOfLines={3}>{proj.description}</Text>

                <View style={{ marginTop: 10 }}>
                  <View style={styles.progressLabelRow}>
                    <Text style={styles.metaText}>Progress</Text>
                    <Text style={styles.metaText}>{proj.progressPercent}%</Text>
                  </View>
                  <ProgressBar progress={proj.progressPercent / 100} />
                </View>

                {proj.technologies.length > 0 ? (
                  <View style={styles.techRow}>
                    {proj.technologies.slice(0, 5).map((tech) => (
                      <View key={tech} style={styles.techPill}>
                        <Text style={styles.techPillText}>{tech}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                <View style={styles.actionRow}>
                  <Pressable
                    style={styles.iconAction}
                    onPress={async () => {
                      await innovationHubService.appreciateProject(proj.id);
                      await loadOverview();
                    }}>
                    <Ionicons name={proj.hasAppreciated ? 'flame' : 'flame-outline'} size={17} color="#FF3B5C" />
                    <Text style={styles.metaText}>{proj.appreciations}</Text>
                  </Pressable>
                  <Pressable
                    style={styles.iconAction}
                    onPress={async () => {
                      await innovationHubService.toggleSaveProject(proj.id);
                      await loadOverview();
                    }}>
                    <Ionicons name={proj.isSaved ? 'bookmark' : 'bookmark-outline'} size={17} color="#A78BFA" />
                    <Text style={styles.metaText}>{proj.savedCount}</Text>
                  </Pressable>
                  <Pressable style={styles.iconAction} onPress={() => void openDetail(proj)}>
                    <Ionicons name="chatbubbles-outline" size={17} color={THEME.colors.textSecondary} />
                    <Text style={styles.metaText}>{proj.feedbackCount}</Text>
                  </Pressable>
                  <Pressable style={styles.openBtn} onPress={() => void openDetail(proj)}>
                    <Text style={styles.btnSmallText}>Open</Text>
                  </Pressable>
                </View>
              </GlowingCard>
            ))
          )}
        </Animated.View>
      ) : null}

      {/* CREATE / IMPORT */}
      {subTab === 'create' ? (
        <View>
          <GlassCard style={styles.sectionCard}>
            <SectionTitle title="Import from Existing Tools" />
            <Text style={styles.metaText}>Bring your work into the Innovation Hub without duplicating modules.</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {MODULE_SHORTCUTS.map((mod) => (
                <Pressable
                  key={mod.id}
                  style={styles.importChip}
                  onPress={() => void handleImportModule(mod.id, mod.label)}>
                  <Ionicons name={mod.icon} size={15} color="#FF3B5C" />
                  <Text style={styles.importChipText}>{mod.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </GlassCard>

          <GlassCard style={styles.sectionCard}>
            <SectionTitle title="Create Innovation Project" />
            <TextInput value={title} onChangeText={setTitle} placeholder="Project Title *" placeholderTextColor={THEME.colors.textMuted} style={styles.input} />
            <TextInput value={description} onChangeText={setDescription} placeholder="Description (what does it do?) *" placeholderTextColor={THEME.colors.textMuted} style={[styles.input, styles.multiline]} multiline />
            <TextInput value={problemStatement} onChangeText={setProblemStatement} placeholder="Problem Statement" placeholderTextColor={THEME.colors.textMuted} style={[styles.input, styles.multiline]} multiline />
            <TextInput value={proposedSolution} onChangeText={setProposedSolution} placeholder="Proposed Solution" placeholderTextColor={THEME.colors.textMuted} style={[styles.input, styles.multiline]} multiline />

            <Text style={styles.fieldLabel}>Category (13 Supported)</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {(overview?.categories ?? []).map((cat) => (
                <Pressable
                  key={cat.id}
                  onPress={() => setCategory(cat.id)}
                  style={[styles.catChip, category === cat.id && styles.catChipActive]}>
                  <Text style={[styles.catChipText, category === cat.id && styles.catChipTextActive]}>{cat.label}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <TextInput value={techInput} onChangeText={setTechInput} placeholder="Technologies (comma separated, e.g. Python, ESP32)" placeholderTextColor={THEME.colors.textMuted} style={styles.input} />
            <TextInput value={materialsInput} onChangeText={setMaterialsInput} placeholder="Required Materials (comma separated)" placeholderTextColor={THEME.colors.textMuted} style={styles.input} />
            <TextInput value={learningObjectives} onChangeText={setLearningObjectives} placeholder="Learning Objectives" placeholderTextColor={THEME.colors.textMuted} style={styles.input} />
            <TextInput value={documentation} onChangeText={setDocumentation} placeholder="Documentation / How to reproduce" placeholderTextColor={THEME.colors.textMuted} style={[styles.input, styles.multiline]} multiline />
            <TextInput value={sourceCode} onChangeText={setSourceCode} placeholder="Source Code Snippet (scanned for secrets; never executed)" placeholderTextColor={THEME.colors.textMuted} style={[styles.input, styles.codeInput]} multiline />
            <TextInput value={imageUrl} onChangeText={setImageUrl} placeholder="Cover Image HTTPS URL (optional)" placeholderTextColor={THEME.colors.textMuted} style={styles.input} />
            <TextInput value={demoVideoUrl} onChangeText={setDemoVideoUrl} placeholder="Demo Video HTTPS URL (optional)" placeholderTextColor={THEME.colors.textMuted} style={styles.input} />

            <Text style={styles.fieldLabel}>Status</Text>
            <View style={styles.chipRow}>
              {(['draft', 'published', 'completed'] as InnovationProjectStatus[]).map((s) => (
                <Pressable key={s} onPress={() => setStatus(s)} style={[styles.filterChip, status === s && styles.filterChipActive]}>
                  <Text style={[styles.filterChipText, status === s && styles.filterChipTextActive]}>{s.toUpperCase()}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.switchRow}>
              <Text style={styles.bodyText}>Team Collaboration Project</Text>
              <Switch value={isTeam} onValueChange={setIsTeam} trackColor={{ true: '#FF3B5C', false: '#334155' }} />
            </View>
            <View style={styles.switchRow}>
              <Text style={[styles.bodyText, { flex: 1, paddingRight: 8 }]}>I confirm this is original or properly attributed work with no private secrets.</Text>
              <Switch value={copyrightOk} onValueChange={setCopyrightOk} trackColor={{ true: '#10B981', false: '#334155' }} />
            </View>

            <PrimaryButton title={creating ? 'Saving...' : 'Save Innovation Project'} onPress={() => void handleCreate()} disabled={creating} />
          </GlassCard>
        </View>
      ) : null}

      {/* CHALLENGES */}
      {subTab === 'challenges' ? (
        <View>
          <GlassCard style={styles.sectionCard}>
            <SectionTitle title="Innovation Challenges" />
            <Text style={styles.metaText}>Transparent educational scoring rubrics. Select one of your projects to submit.</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {(overview?.projects ?? []).filter((p) => p.isOwner).map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => setSubmitProjectId(p.id)}
                  style={[styles.catChip, submitProjectId === p.id && styles.catChipActive]}>
                  <Text style={[styles.catChipText, submitProjectId === p.id && styles.catChipTextActive]}>{p.title}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </GlassCard>
          {(overview?.challenges ?? []).map((chal) => (
            <GlowingCard key={chal.id} variant="crimson" style={styles.sectionCard}>
              <View style={styles.projectHeaderRow}>
                <Text style={styles.categoryBadge}>{chal.difficulty.toUpperCase()}</Text>
                <Text style={styles.xpBadge}>+{chal.xpReward} XP</Text>
              </View>
              <Text style={styles.projectTitle}>{chal.title}</Text>
              <Text style={styles.bodyText}>{chal.description}</Text>
              <Text style={[styles.metaText, { marginTop: 6 }]}>
                Deadline: {new Date(chal.deadline).toLocaleDateString()} · {chal.submissionCount} submissions
              </Text>
              <View style={styles.rubricBox}>
                {chal.scoringCriteria.map((c) => (
                  <View key={c.label} style={styles.rubricRow}>
                    <Text style={styles.metaText}>{c.label}</Text>
                    <Text style={styles.metaText}>{c.maxPoints} pts</Text>
                  </View>
                ))}
              </View>
              <SecondaryButton
                title="Submit Selected Project"
                onPress={async () => {
                  if (!submitProjectId) {
                    flash('Create one of your own projects first.');
                    return;
                  }
                  try {
                    await innovationHubService.submitToChallenge(chal.id, { projectId: submitProjectId });
                    flash('Submitted to challenge!');
                    await loadOverview();
                  } catch (err) {
                    flash(err instanceof Error ? err.message : 'Submission failed.');
                  }
                }}
              />
            </GlowingCard>
          ))}
        </View>
      ) : null}

      {/* AI INNOVATION MENTOR */}
      {subTab === 'mentor' ? (
        <GlassCard style={styles.sectionCard}>
          <SectionTitle title="Obito AI Innovation Mentor" />
          <Text style={styles.metaText}>Powered by existing Gemini provider. Suggestions are labeled clearly as AI-generated.</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {MENTOR_MODES.map((m) => (
              <Pressable key={m.id} onPress={() => setMentorMode(m.id)} style={[styles.catChip, mentorMode === m.id && styles.catChipActive]}>
                <Text style={[styles.catChipText, mentorMode === m.id && styles.catChipTextActive]}>{m.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <View style={styles.chipRow}>
            {(['beginner', 'intermediate', 'advanced'] as InnovationSkillLevel[]).map((lvl) => (
              <Pressable key={lvl} onPress={() => setMentorLevel(lvl)} style={[styles.filterChip, mentorLevel === lvl && styles.filterChipActive]}>
                <Text style={[styles.filterChipText, mentorLevel === lvl && styles.filterChipTextActive]}>{lvl.toUpperCase()}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={mentorPrompt}
            onChangeText={setMentorPrompt}
            placeholder="Describe your idea, problem, or code question..."
            placeholderTextColor={THEME.colors.textMuted}
            style={[styles.input, styles.multiline]}
            multiline
          />
          <PrimaryButton title={mentorLoading ? 'Thinking...' : 'Ask Innovation Mentor'} onPress={() => void handleAskMentor()} disabled={mentorLoading} />
          {mentorResult ? (
            <View style={styles.aiResultBox}>
              <Text style={styles.aiNoticeBadge}>🤖 {mentorResult.aiNotice}</Text>
              <RichAiMessageText content={mentorResult.response} />
            </View>
          ) : null}
        </GlassCard>
      ) : null}

      {/* BADGES & IN-APP CERTIFICATES */}
      {subTab === 'badges' ? (
        <View>
          <GlassCard style={styles.sectionCard}>
            <SectionTitle title="Innovation Badges & Certificates" />
            <Text style={styles.disclaimerText}>
              {overview?.certificateDisclaimer ?? 'In-app OBITO AI achievement only — not an official academic or professional qualification.'}
            </Text>
          </GlassCard>
          {!overview || overview.achievements.length === 0 ? (
            <EmptyState
              title="No badges earned yet"
              description="Create, publish, collaborate, or submit a project to a challenge to earn your first in-app badge."
              actionLabel="Start Innovating"
              onAction={() => setSubTab('create')}
            />
          ) : (
            overview.achievements.map((ach) => (
              <GlowingCard key={ach.id} variant={ach.kind === 'certificate' ? 'purple' : 'crimson'} style={styles.sectionCard}>
                <View style={styles.projectHeaderRow}>
                  <Ionicons name={ach.kind === 'certificate' ? 'document-text' : 'ribbon'} size={20} color="#FF3B5C" />
                  <Text style={styles.categoryBadge}>{ach.kind === 'certificate' ? 'IN-APP CERTIFICATE' : 'BADGE'}</Text>
                </View>
                <Text style={styles.projectTitle}>{ach.title}</Text>
                <Text style={styles.bodyText}>{ach.description}</Text>
                <Text style={styles.disclaimerText}>{ach.disclaimer}</Text>
              </GlowingCard>
            ))
          )}
        </View>
      ) : null}

      {/* PROJECT DETAIL MODAL */}
      <Modal visible={Boolean(selectedDetail) || detailLoading} animationType="slide" transparent onRequestClose={() => setSelectedDetail(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.projectTitle} numberOfLines={1}>{selectedDetail?.project.title ?? 'Loading...'}</Text>
              <Pressable onPress={() => setSelectedDetail(null)}>
                <Ionicons name="close" size={24} color="#fff" />
              </Pressable>
            </View>
            {selectedDetail ? (
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={styles.metaText}>
                  {selectedDetail.project.categoryLabel} · {selectedDetail.project.status.toUpperCase()} · v{selectedDetail.project.version} · By {selectedDetail.project.authorAlias}
                </Text>
                <Text style={[styles.bodyText, { marginTop: 8 }]}>{selectedDetail.project.description}</Text>
                {selectedDetail.project.problemStatement ? <Text style={styles.detailBlock}><Text style={styles.boldLabel}>Problem: </Text>{selectedDetail.project.problemStatement}</Text> : null}
                {selectedDetail.project.proposedSolution ? <Text style={styles.detailBlock}><Text style={styles.boldLabel}>Solution: </Text>{selectedDetail.project.proposedSolution}</Text> : null}
                {selectedDetail.project.documentation ? <Text style={styles.detailBlock}><Text style={styles.boldLabel}>Docs: </Text>{selectedDetail.project.documentation}</Text> : null}
                {selectedDetail.project.sourceCode ? (
                  <View style={styles.codeBox}>
                    <Text style={styles.safetySmall}>⚠️ Static view only — never executed</Text>
                    <Text style={styles.codeText}>{selectedDetail.project.sourceCode}</Text>
                  </View>
                ) : null}

                {/* Owner quick status actions */}
                {selectedDetail.project.isOwner ? (
                  <View style={[styles.chipRow, { marginTop: 10 }]}>
                    {selectedDetail.project.status !== 'published' ? (
                      <Pressable style={styles.acceptBtn} onPress={async () => {
                        await innovationHubService.updateProject(selectedDetail.project.id, { status: 'published', versionSummary: 'Published project' });
                        await refreshSelectedDetail(selectedDetail.project.id);
                      }}><Text style={styles.btnSmallText}>Publish</Text></Pressable>
                    ) : null}
                    {selectedDetail.project.status !== 'completed' ? (
                      <Pressable style={styles.openBtn} onPress={async () => {
                        await innovationHubService.updateProject(selectedDetail.project.id, { status: 'completed', versionSummary: 'Marked completed' });
                        await refreshSelectedDetail(selectedDetail.project.id);
                      }}><Text style={styles.btnSmallText}>Complete</Text></Pressable>
                    ) : null}
                    <Pressable style={styles.declineBtn} onPress={async () => {
                      await innovationHubService.deleteProject(selectedDetail.project.id);
                      setSelectedDetail(null);
                      flash('Project deleted.');
                      await loadOverview();
                    }}><Text style={styles.btnSmallText}>Delete</Text></Pressable>
                  </View>
                ) : null}

                {/* Milestones */}
                <Text style={styles.subHeading}>Milestones ({selectedDetail.milestones.length})</Text>
                {selectedDetail.milestones.map((ms) => (
                  <Pressable
                    key={ms.id}
                    style={styles.listRow}
                    onPress={async () => {
                      await innovationHubService.toggleMilestone(selectedDetail.project.id, ms.id);
                      await refreshSelectedDetail(selectedDetail.project.id);
                    }}>
                    <Ionicons name={ms.completed ? 'checkbox' : 'square-outline'} size={18} color={ms.completed ? '#10B981' : THEME.colors.textMuted} />
                    <Text style={[styles.bodyText, { flex: 1, marginLeft: 8 }]}>{ms.title}</Text>
                  </Pressable>
                ))}
                {selectedDetail.project.myRole ? (
                  <View style={styles.inlineAdd}>
                    <TextInput value={newMilestoneTitle} onChangeText={setNewMilestoneTitle} placeholder="Add milestone..." placeholderTextColor={THEME.colors.textMuted} style={[styles.input, { flex: 1, marginBottom: 0 }]} />
                    <Pressable style={styles.openBtn} onPress={async () => {
                      if (!newMilestoneTitle.trim()) return;
                      await innovationHubService.addMilestone(selectedDetail.project.id, { title: newMilestoneTitle.trim() });
                      setNewMilestoneTitle('');
                      await refreshSelectedDetail(selectedDetail.project.id);
                    }}><Text style={styles.btnSmallText}>Add</Text></Pressable>
                  </View>
                ) : null}

                {/* Tasks */}
                <Text style={styles.subHeading}>Team Tasks ({selectedDetail.tasks.length})</Text>
                {selectedDetail.tasks.map((t) => (
                  <Pressable
                    key={t.id}
                    style={styles.listRow}
                    onPress={async () => {
                      const next = t.status === 'todo' ? 'in_progress' : t.status === 'in_progress' ? 'done' : 'todo';
                      await innovationHubService.updateTask(selectedDetail.project.id, t.id, { status: next });
                      await refreshSelectedDetail(selectedDetail.project.id);
                    }}>
                    <Text style={styles.statusPillText}>{t.status.toUpperCase()}</Text>
                    <Text style={[styles.bodyText, { flex: 1, marginLeft: 8 }]}>{t.title}</Text>
                    <Text style={styles.metaText}>{t.assigneeAlias}</Text>
                  </Pressable>
                ))}
                {selectedDetail.project.myRole ? (
                  <View style={styles.inlineAdd}>
                    <TextInput value={newTaskTitle} onChangeText={setNewTaskTitle} placeholder="Add task..." placeholderTextColor={THEME.colors.textMuted} style={[styles.input, { flex: 1, marginBottom: 0 }]} />
                    <Pressable style={styles.openBtn} onPress={async () => {
                      if (!newTaskTitle.trim()) return;
                      await innovationHubService.addTask(selectedDetail.project.id, { title: newTaskTitle.trim() });
                      setNewTaskTitle('');
                      await refreshSelectedDetail(selectedDetail.project.id);
                    }}><Text style={styles.btnSmallText}>Add</Text></Pressable>
                  </View>
                ) : null}

                {/* Version History */}
                <Text style={styles.subHeading}>Version History ({selectedDetail.versions.length})</Text>
                {selectedDetail.versions.slice(0, 5).map((v) => (
                  <Text key={v.id} style={styles.metaText}>v{v.version} · {v.summary} ({v.authorAlias})</Text>
                ))}

                {/* Moderated Discussions / Feedback */}
                <Text style={styles.subHeading}>Feedback & Discussion ({selectedDetail.feedback.length})</Text>
                {selectedDetail.feedback.map((f) => (
                  <View key={f.id} style={styles.feedbackCard}>
                    <Text style={styles.metaText}>{f.authorAlias} · {f.kind}</Text>
                    <Text style={styles.bodyText}>{f.content}</Text>
                  </View>
                ))}
                <View style={styles.inlineAdd}>
                  <TextInput value={newFeedback} onChangeText={setNewFeedback} placeholder="Share constructive feedback..." placeholderTextColor={THEME.colors.textMuted} style={[styles.input, { flex: 1, marginBottom: 0 }]} />
                  <Pressable style={styles.openBtn} onPress={async () => {
                    if (!newFeedback.trim()) return;
                    await innovationHubService.addFeedback(selectedDetail.project.id, { content: newFeedback.trim(), kind: 'feedback' });
                    setNewFeedback('');
                    await refreshSelectedDetail(selectedDetail.project.id);
                  }}><Text style={styles.btnSmallText}>Send</Text></Pressable>
                </View>

                <Pressable
                  style={styles.reportLink}
                  onPress={async () => {
                    await innovationHubService.reportContent({ targetType: 'project', targetId: selectedDetail.project.id, reason: 'Flagged by student for safety review' });
                    flash('Reported for moderator review.');
                  }}>
                  <Ionicons name="shield-outline" size={14} color="#F87171" />
                  <Text style={styles.reportText}>Report Project</Text>
                </Pressable>
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10 },
  subTabRow: { gap: 8, paddingVertical: 4 },
  subTabChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: 'rgba(18, 18, 30, 0.9)', borderWidth: 1, borderColor: 'rgba(255,59,92,0.22)' },
  subTabChipActive: { backgroundColor: '#C81E3A', borderColor: '#FF3B5C' },
  subTabText: { color: THEME.colors.textSecondary, fontSize: 13, fontWeight: '600' },
  subTabTextActive: { color: '#FFFFFF' },
  toastBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10, backgroundColor: 'rgba(16, 185, 129, 0.9)' },
  toastText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  sectionCard: { padding: 14, marginBottom: 10 },
  projectCard: { padding: 14, marginBottom: 12 },
  coverImage: { width: '100%', height: 150, borderRadius: 12, marginBottom: 10 },
  projectHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  statusPill: { backgroundColor: 'rgba(200, 30, 58, 0.25)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(255,59,92,0.4)' },
  statusPillText: { color: '#FF6B84', fontSize: 10, fontWeight: '700' },
  categoryBadge: { color: '#A78BFA', fontSize: 11, fontWeight: '700' },
  xpBadge: { color: '#34D399', fontSize: 12, fontWeight: '700' },
  projectTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  cardHeading: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', marginBottom: 6 },
  subHeading: { color: '#FF6B84', fontSize: 14, fontWeight: '700', marginTop: 14, marginBottom: 6 },
  itemTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  metaText: { color: THEME.colors.textMuted, fontSize: 12 },
  bodyText: { color: THEME.colors.textSecondary, fontSize: 13, lineHeight: 19 },
  boldLabel: { color: '#FFFFFF', fontWeight: '700' },
  detailBlock: { color: THEME.colors.textSecondary, fontSize: 13, marginTop: 8, lineHeight: 19 },
  input: { backgroundColor: 'rgba(9, 10, 18, 0.85)', borderWidth: 1, borderColor: 'rgba(148,163,184,0.22)', borderRadius: 10, color: '#fff', paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, marginBottom: 8 },
  multiline: { minHeight: 72, textAlignVertical: 'top' },
  codeInput: { minHeight: 90, fontFamily: 'monospace', textAlignVertical: 'top' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 6 },
  filterChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, backgroundColor: 'rgba(30, 32, 48, 0.8)' },
  filterChipActive: { backgroundColor: '#C81E3A' },
  filterChipText: { color: THEME.colors.textSecondary, fontSize: 11, fontWeight: '700' },
  filterChipTextActive: { color: '#fff' },
  catChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, backgroundColor: 'rgba(30, 26, 48, 0.85)', borderWidth: 1, borderColor: 'rgba(167,139,250,0.25)' },
  catChipActive: { backgroundColor: '#5B21B6', borderColor: '#A78BFA' },
  catChipText: { color: THEME.colors.textSecondary, fontSize: 12 },
  catChipTextActive: { color: '#fff', fontWeight: '600' },
  importChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, backgroundColor: 'rgba(200,30,58,0.16)', borderWidth: 1, borderColor: 'rgba(255,59,92,0.35)' },
  importChipText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  progressLabelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  techRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  techPill: { backgroundColor: 'rgba(91,33,182,0.3)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  techPillText: { color: '#C4B5FD', fontSize: 11 },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 12 },
  iconAction: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  openBtn: { marginLeft: 'auto', backgroundColor: '#C81E3A', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  acceptBtn: { backgroundColor: '#059669', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  declineBtn: { backgroundColor: '#475569', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  btnSmallText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  inviteRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  fieldLabel: { color: THEME.colors.textSecondary, fontSize: 12, fontWeight: '700', marginTop: 4 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 8 },
  rubricBox: { backgroundColor: 'rgba(9,10,18,0.65)', borderRadius: 10, padding: 10, marginVertical: 10, gap: 4 },
  rubricRow: { flexDirection: 'row', justifyContent: 'space-between' },
  aiResultBox: { marginTop: 12, padding: 12, borderRadius: 10, backgroundColor: 'rgba(9,10,18,0.75)', borderWidth: 1, borderColor: 'rgba(167,139,250,0.35)' },
  aiNoticeBadge: { color: '#FCD34D', fontSize: 11, fontWeight: '700', marginBottom: 8 },
  disclaimerText: { color: '#FCD34D', fontSize: 11, marginTop: 6, fontStyle: 'italic' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.78)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#0F1020', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16, maxHeight: '88%', borderTopWidth: 1, borderColor: 'rgba(255,59,92,0.4)' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  codeBox: { backgroundColor: '#090A12', borderRadius: 8, padding: 10, marginTop: 8, borderWidth: 1, borderColor: 'rgba(148,163,184,0.2)' },
  safetySmall: { color: '#FCD34D', fontSize: 10, marginBottom: 4 },
  codeText: { color: '#A5F3FC', fontFamily: 'monospace', fontSize: 11 },
  listRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  inlineAdd: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  feedbackCard: { backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 8, padding: 8, marginVertical: 4 },
  reportLink: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 16, paddingVertical: 8 },
  reportText: { color: '#F87171', fontSize: 12, fontWeight: '600' },
});
