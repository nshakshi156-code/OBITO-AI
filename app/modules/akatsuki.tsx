import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { KamuiCinematicBackground, LoadingAnimation } from '@/components/animations';
import { GlassCard, GlowingCard } from '@/components/cards';
import {
  CustomHeader,
  EmptyState,
  ErrorMessage,
  PrimaryButton,
  ProgressBar,
  RichAiMessageText,
  ScreenContainer,
  SecondaryButton,
  SectionTitle,
} from '@/components/common';
import { THEME } from '@/constants/theme';
import {
  akatsukiService,
  type AkatsukiWorkspace,
  type PostType,
  type ProjectCategory,
} from '@/services/api/akatsukiService';

type CommunityTab = 'home' | 'rooms' | 'projects' | 'groups' | 'ai' | 'safety';

const POST_TYPES: { id: PostType | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'explanation', label: 'Explanation' },
  { id: 'notes', label: 'Notes' },
  { id: 'code', label: 'Code' },
  { id: 'robotics', label: 'Robotics' },
  { id: 'science', label: 'Science' },
  { id: 'question', label: 'Question' },
];

const PROJECT_CATEGORIES: { id: ProjectCategory; label: string }[] = [
  { id: 'coding', label: 'Coding' },
  { id: 'robotics', label: 'Robotics' },
  { id: 'virtual_lab', label: 'Virtual Lab' },
  { id: 'science_model', label: 'Science Model' },
  { id: 'research', label: 'Research' },
  { id: 'creative', label: 'Creative' },
];

export default function AkatsukiScreen() {
  const [tab, setTab] = useState<CommunityTab>('home');
  const [workspace, setWorkspace] = useState<AkatsukiWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);

  // Filters
  const [roomFilter, setRoomFilter] = useState<string>('all');
  const [postTypeFilter, setPostTypeFilter] = useState<PostType | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<'latest' | 'popular'>('latest');

  // Post Composer
  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postCode, setPostCode] = useState('');
  const [postType, setPostType] = useState<PostType>('explanation');
  const [postRoom, setPostRoom] = useState('math-academy');
  const [editingPostId, setEditingPostId] = useState<string | null>(null);

  // Comments
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});

  // Project Composer
  const [projTitle, setProjTitle] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projCat, setProjCat] = useState<ProjectCategory>('coding');
  const [projTech, setProjTech] = useState('');
  const [projObj, setProjObj] = useState('');

  // Study Group Composer
  const [groupName, setGroupName] = useState('');
  const [groupMission, setGroupMission] = useState('');
  const groupRoom = 'cs-academy';

  // AI Assistant
  const [aiMode, setAiMode] = useState<'explain' | 'summarize' | 'code_help' | 'review_accuracy'>('explain');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiResult, setAiResult] = useState<{ verificationNotice: string; response: string } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const loadWorkspace = useCallback(async () => {
    try {
      setErrorText(null);
      const data = await akatsukiService.getWorkspace({
        roomId: roomFilter,
        postType: postTypeFilter,
        query: searchQuery,
        sort: sortMode,
      });
      setWorkspace(data);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to load Akatsuki Community.');
    } finally {
      setLoading(false);
    }
  }, [postTypeFilter, roomFilter, searchQuery, sortMode]);

  useEffect(() => {
    let active = true;
    akatsukiService
      .getWorkspace({
        roomId: roomFilter,
        postType: postTypeFilter,
        query: searchQuery,
        sort: sortMode,
      })
      .then((data) => {
        if (!active) return;
        setWorkspace(data);
        setErrorText(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorText(err instanceof Error ? err.message : 'Unable to load Akatsuki Community.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [postTypeFilter, roomFilter, searchQuery, sortMode]);

  const handleSavePost = async () => {
    if (!postTitle.trim() || !postContent.trim()) return;
    setErrorText(null);
    try {
      if (editingPostId) {
        await akatsukiService.updatePost(editingPostId, {
          title: postTitle,
          content: postContent,
          codeSnippet: postCode,
        });
        setEditingPostId(null);
      } else {
        await akatsukiService.createPost({
          roomId: postRoom,
          postType,
          title: postTitle,
          content: postContent,
          codeSnippet: postCode,
        });
      }
      setPostTitle('');
      setPostContent('');
      setPostCode('');
      await loadWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to publish post.');
    }
  };

  const handleCreateProject = async () => {
    if (!projTitle.trim() || !projDesc.trim()) return;
    setErrorText(null);
    try {
      await akatsukiService.createProject({
        title: projTitle,
        description: projDesc,
        category: projCat,
        technologies: projTech
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        learningObjectives: projObj,
        progressPercent: 100,
      });
      setProjTitle('');
      setProjDesc('');
      setProjTech('');
      setProjObj('');
      await loadWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to publish project.');
    }
  };

  const handleCreateGroup = async () => {
    if (!groupName.trim() || !groupMission.trim()) return;
    setErrorText(null);
    try {
      await akatsukiService.createStudyGroup({
        name: groupName,
        roomId: groupRoom,
        missionTitle: groupMission,
      });
      setGroupName('');
      setGroupMission('');
      await loadWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to create study group.');
    }
  };

  const handleRunAi = async () => {
    if (!aiPrompt.trim()) return;
    setAiLoading(true);
    setErrorText(null);
    try {
      const res = await akatsukiService.runAiAssistant(aiMode, aiPrompt);
      setAiResult({ verificationNotice: res.verificationNotice, response: res.response });
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'AI Community Assistant failed.');
    } finally {
      setAiLoading(false);
    }
  };

  if (loading && !workspace) {
    return (
      <ScreenContainer>
        <KamuiCinematicBackground atmosphere="dashboard" />
        <CustomHeader title="Akatsuki Community" subtitle="Global Shinobi Network" showBackButton />
        <LoadingAnimation label="Entering Akatsuki Network..." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer padded={false}>
      <KamuiCinematicBackground atmosphere="dashboard" />
      <CustomHeader
        title="Akatsuki Community"
        subtitle={
          workspace
            ? `${workspace.profile.pseudonymousAlias} • Safe Learning Network`
            : 'Global Shinobi Learning Network'
        }
        showBackButton
      />

      <View style={styles.tabBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabScroll}>
          {(
            [
              { id: 'home', label: 'Feed', icon: 'newspaper-outline' },
              { id: 'rooms', label: 'Rooms', icon: 'school-outline' },
              { id: 'projects', label: 'Projects', icon: 'rocket-outline' },
              { id: 'groups', label: 'Groups', icon: 'people-outline' },
              { id: 'ai', label: 'AI Sensei', icon: 'eye-outline' },
              { id: 'safety', label: 'Safety & Alerts', icon: 'shield-checkmark-outline' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setTab(item.id)}
                style={[styles.tabPill, active && styles.tabPillActive]}
              >
                <Ionicons
                  name={item.icon}
                  size={15}
                  color={active ? '#FFFFFF' : THEME.colors.textSecondary}
                />
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {errorText ? <ErrorMessage message={errorText} onRetry={() => void loadWorkspace()} /> : null}

        {workspace && !workspace.profile.optedIn ? (
          <GlowingCard variant="purple">
            <SectionTitle title="Optional Pseudonymous Participation" />
            <Text style={styles.bodyText}>
              You are browsing as <Text style={styles.bold}>{workspace.profile.pseudonymousAlias}</Text>.
              Participation is completely optional. Your real name, email, phone, and location are never shared.
            </Text>
            <View style={{ marginTop: 10 }}>
              <PrimaryButton
                title="Opt In to Community Posting"
                onPress={async () => {
                  await akatsukiService.updatePrivacy({ optedIn: true });
                  await loadWorkspace();
                }}
              />
            </View>
          </GlowingCard>
        ) : null}

        {tab === 'home' && workspace ? (
          <View style={styles.sectionGap}>
            <GlassCard>
              <SectionTitle title="Search & Filter Discussions" />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search posts, tags, code, or topics..."
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.input}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                <View style={styles.chipRow}>
                  {POST_TYPES.map((pt) => (
                    <Pressable
                      key={pt.id}
                      onPress={() => setPostTypeFilter(pt.id)}
                      style={[styles.chip, postTypeFilter === pt.id && styles.chipActive]}
                    >
                      <Text style={styles.chipText}>{pt.label}</Text>
                    </Pressable>
                  ))}
                  <Pressable
                    onPress={() => setSortMode((s) => (s === 'latest' ? 'popular' : 'latest'))}
                    style={styles.chip}
                  >
                    <Text style={styles.chipText}>Sort: {sortMode}</Text>
                  </Pressable>
                </View>
              </ScrollView>
            </GlassCard>

            {workspace.profile.optedIn ? (
              <GlowingCard variant="crimson">
                <SectionTitle title={editingPostId ? 'Edit Educational Post' : 'Share Knowledge'} />
                <TextInput
                  value={postTitle}
                  onChangeText={setPostTitle}
                  placeholder="Post title (e.g., Newton's 2nd Law Visual Breakdown)"
                  placeholderTextColor={THEME.colors.textMuted}
                  style={styles.input}
                />
                <TextInput
                  value={postContent}
                  onChangeText={setPostContent}
                  placeholder="Write your explanation, notes, or question (no personal info)..."
                  placeholderTextColor={THEME.colors.textMuted}
                  multiline
                  style={[styles.input, { minHeight: 72, marginTop: 8 }]}
                />
                <TextInput
                  value={postCode}
                  onChangeText={setPostCode}
                  placeholder="Optional code snippet..."
                  placeholderTextColor={THEME.colors.textMuted}
                  multiline
                  style={[styles.input, { minHeight: 48, marginTop: 8 }]}
                />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                  <View style={styles.chipRow}>
                    {POST_TYPES.filter((p) => p.id !== 'all').map((pt) => (
                      <Pressable
                        key={pt.id}
                        onPress={() => setPostType(pt.id as PostType)}
                        style={[styles.chip, postType === pt.id && styles.chipActive]}
                      >
                        <Text style={styles.chipText}>{pt.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                </ScrollView>
                <View style={styles.rowActions}>
                  <PrimaryButton
                    title={editingPostId ? 'Save Changes' : 'Publish Post'}
                    onPress={() => void handleSavePost()}
                    style={{ flex: 1 }}
                  />
                  {editingPostId ? (
                    <SecondaryButton
                      title="Cancel"
                      onPress={() => {
                        setEditingPostId(null);
                        setPostTitle('');
                        setPostContent('');
                        setPostCode('');
                      }}
                    />
                  ) : null}
                </View>
              </GlowingCard>
            ) : null}

            {workspace.posts.length === 0 ? (
              <EmptyState
                title="No Posts Yet"
                description="Be the first student to share an educational explanation, study note, or question."
              />
            ) : (
              workspace.posts.map((post) => (
                <GlassCard key={post.id}>
                  <View style={styles.cardHeader}>
                    <Text style={styles.metaBadge}>
                      {post.authorAlias} • {post.postType.toUpperCase()}
                    </Text>
                    <Pressable
                      onPress={async () => {
                        await akatsukiService.toggleSavePost(post.id);
                        await loadWorkspace();
                      }}
                    >
                      <Ionicons
                        name={post.isSaved ? 'bookmark' : 'bookmark-outline'}
                        size={18}
                        color={THEME.colors.purpleGlow}
                      />
                    </Pressable>
                  </View>
                  <Text style={styles.cardTitle}>{post.title}</Text>
                  <Text style={styles.bodyText}>{post.content}</Text>
                  {post.codeSnippet ? (
                    <View style={styles.codeBox}>
                      <Text style={styles.codeText}>{post.codeSnippet}</Text>
                    </View>
                  ) : null}

                  <View style={styles.rowActions}>
                    <SecondaryButton
                      title={`Helpful (${post.reactions.helpful})`}
                      onPress={async () => {
                        await akatsukiService.reactToPost(post.id, 'helpful');
                        await loadWorkspace();
                      }}
                    />
                    <SecondaryButton
                      title={`Insightful (${post.reactions.insightful})`}
                      onPress={async () => {
                        await akatsukiService.reactToPost(post.id, 'insightful');
                        await loadWorkspace();
                      }}
                    />
                  </View>

                  <View style={[styles.rowActions, { marginTop: 8 }]}>
                    {post.isOwner ? (
                      <>
                        <SecondaryButton
                          title="Edit"
                          onPress={() => {
                            setEditingPostId(post.id);
                            setPostTitle(post.title);
                            setPostContent(post.content);
                            setPostCode(post.codeSnippet);
                          }}
                        />
                        <SecondaryButton
                          title="Delete"
                          onPress={async () => {
                            await akatsukiService.deletePost(post.id);
                            await loadWorkspace();
                          }}
                        />
                      </>
                    ) : (
                      <>
                        <SecondaryButton
                          title="Report"
                          onPress={async () => {
                            await akatsukiService.reportContent({
                              targetType: 'post',
                              targetId: post.id,
                              reason: 'Flagged for moderator review',
                            });
                            await loadWorkspace();
                          }}
                        />
                        <SecondaryButton
                          title="Block"
                          onPress={async () => {
                            await akatsukiService.blockAlias(post.authorAlias, true);
                            await loadWorkspace();
                          }}
                        />
                      </>
                    )}
                  </View>

                  {post.comments.map((c) => (
                    <View key={c.id} style={styles.commentBox}>
                      <Text style={styles.commentAuthor}>{c.authorAlias}</Text>
                      <Text style={styles.bodyText}>{c.content}</Text>
                    </View>
                  ))}

                  <View style={styles.commentRow}>
                    <TextInput
                      value={commentInputs[post.id] ?? ''}
                      onChangeText={(txt) => setCommentInputs((prev) => ({ ...prev, [post.id]: txt }))}
                      placeholder="Add respectful comment..."
                      placeholderTextColor={THEME.colors.textMuted}
                      style={[styles.input, { flex: 1 }]}
                    />
                    <PrimaryButton
                      title="Reply"
                      onPress={async () => {
                        const val = (commentInputs[post.id] ?? '').trim();
                        if (!val) return;
                        await akatsukiService.addPostComment(post.id, val);
                        setCommentInputs((prev) => ({ ...prev, [post.id]: '' }));
                        await loadWorkspace();
                      }}
                    />
                  </View>
                </GlassCard>
              ))
            )}
          </View>
        ) : null}

        {tab === 'rooms' && workspace ? (
          <View style={styles.sectionGap}>
            <SectionTitle title="10 Learning Discussion Rooms" />
            {workspace.rooms.map((room) => (
              <GlassCard key={room.id}>
                <Text style={styles.cardTitle}>{room.name}</Text>
                <Text style={styles.bodyText}>{room.description}</Text>
                <Text style={styles.pinnedText}>{room.pinnedMaterial}</Text>
                <Text style={styles.metaText}>Resources: {room.resources.join(' • ')}</Text>
                <View style={{ marginTop: 10 }}>
                  <PrimaryButton
                    title="Filter Feed by Room"
                    onPress={() => {
                      setRoomFilter(room.id);
                      setPostRoom(room.id);
                      setTab('home');
                    }}
                  />
                </View>
              </GlassCard>
            ))}
          </View>
        ) : null}

        {tab === 'projects' && workspace ? (
          <View style={styles.sectionGap}>
            <GlowingCard variant="purple">
              <SectionTitle title="Showcase Student Project" />
              <TextInput
                value={projTitle}
                onChangeText={setProjTitle}
                placeholder="Project title"
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.input}
              />
              <TextInput
                value={projDesc}
                onChangeText={setProjDesc}
                placeholder="Describe your coding, robotics, lab, or science project..."
                placeholderTextColor={THEME.colors.textMuted}
                multiline
                style={[styles.input, { minHeight: 64, marginTop: 8 }]}
              />
              <TextInput
                value={projTech}
                onChangeText={setProjTech}
                placeholder="Technologies used (comma separated)"
                placeholderTextColor={THEME.colors.textMuted}
                style={[styles.input, { marginTop: 8 }]}
              />
              <TextInput
                value={projObj}
                onChangeText={setProjObj}
                placeholder="Learning objectives"
                placeholderTextColor={THEME.colors.textMuted}
                style={[styles.input, { marginTop: 8 }]}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                <View style={styles.chipRow}>
                  {PROJECT_CATEGORIES.map((c) => (
                    <Pressable
                      key={c.id}
                      onPress={() => setProjCat(c.id)}
                      style={[styles.chip, projCat === c.id && styles.chipActive]}
                    >
                      <Text style={styles.chipText}>{c.label}</Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
              <View style={{ marginTop: 10 }}>
                <PrimaryButton title="Publish Project" onPress={() => void handleCreateProject()} />
              </View>
            </GlowingCard>

            {workspace.projects.length === 0 ? (
              <EmptyState title="No Projects Showcased" description="Publish your first coding, robotics, or lab project." />
            ) : (
              workspace.projects.map((pr) => (
                <GlassCard key={pr.id}>
                  <Text style={styles.metaBadge}>
                    {pr.authorAlias} • {pr.category.toUpperCase()}
                  </Text>
                  <Text style={styles.cardTitle}>{pr.title}</Text>
                  <Text style={styles.bodyText}>{pr.description}</Text>
                  {pr.technologies.length > 0 ? (
                    <Text style={styles.metaText}>Tech: {pr.technologies.join(', ')}</Text>
                  ) : null}
                  {pr.learningObjectives ? (
                    <Text style={styles.metaText}>Objective: {pr.learningObjectives}</Text>
                  ) : null}
                  <ProgressBar progress={pr.progressPercent} />
                </GlassCard>
              ))
            )}
          </View>
        ) : null}

        {tab === 'groups' && workspace ? (
          <View style={styles.sectionGap}>
            <GlowingCard variant="crimson">
              <SectionTitle title="Teacher-Managed Study Group" />
              <TextInput
                value={groupName}
                onChangeText={setGroupName}
                placeholder="Study group name"
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.input}
              />
              <TextInput
                value={groupMission}
                onChangeText={setGroupMission}
                placeholder="Group learning mission"
                placeholderTextColor={THEME.colors.textMuted}
                style={[styles.input, { marginTop: 8 }]}
              />
              <View style={{ marginTop: 10 }}>
                <PrimaryButton title="Create Study Group" onPress={() => void handleCreateGroup()} />
              </View>
            </GlowingCard>

            {workspace.studyGroups.length === 0 ? (
              <EmptyState title="No Study Groups" description="Create or join a teacher-managed study group." />
            ) : (
              workspace.studyGroups.map((g) => (
                <GlassCard key={g.id}>
                  <Text style={styles.cardTitle}>{g.name}</Text>
                  <Text style={styles.bodyText}>Mission: {g.missionTitle}</Text>
                  <Text style={styles.metaText}>
                    Lead: {g.teacherAlias} • Members: {g.memberAliases.length} • Progress: {g.progressCount}/{g.targetCount}
                  </Text>
                  <ProgressBar progress={Math.round((g.progressCount / g.targetCount) * 100)} />
                  <View style={styles.rowActions}>
                    <SecondaryButton
                      title="Join Group"
                      onPress={async () => {
                        await akatsukiService.joinStudyGroup(g.id);
                        await loadWorkspace();
                      }}
                    />
                    <PrimaryButton
                      title="Log Progress"
                      onPress={async () => {
                        await akatsukiService.advanceGroupMission(g.id);
                        await loadWorkspace();
                      }}
                    />
                  </View>
                </GlassCard>
              ))
            )}
          </View>
        ) : null}

        {tab === 'ai' ? (
          <View style={styles.sectionGap}>
            <GlowingCard variant="purple">
              <SectionTitle title="SHARINGAN AI Community Assistant" />
              <Text style={styles.metaText}>
                AI responses are clearly labeled and should be verified against official curriculum sources.
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                <View style={styles.chipRow}>
                  {(
                    [
                      { id: 'explain', label: 'Explain Topic' },
                      { id: 'summarize', label: 'Summarize' },
                      { id: 'code_help', label: 'Explain Code' },
                      { id: 'review_accuracy', label: 'Verify Accuracy' },
                    ] as const
                  ).map((m) => (
                    <Pressable
                      key={m.id}
                      onPress={() => setAiMode(m.id)}
                      style={[styles.chip, aiMode === m.id && styles.chipActive]}
                    >
                      <Text style={styles.chipText}>{m.label}</Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
              <TextInput
                value={aiPrompt}
                onChangeText={setAiPrompt}
                placeholder="Paste a discussion topic, code snippet, or explanation to review..."
                placeholderTextColor={THEME.colors.textMuted}
                multiline
                style={[styles.input, { minHeight: 80, marginTop: 8 }]}
              />
              <View style={{ marginTop: 10 }}>
                <PrimaryButton
                  title={aiLoading ? 'Analyzing...' : 'Ask Sharingan AI'}
                  onPress={() => void handleRunAi()}
                />
              </View>
            </GlowingCard>

            {aiResult ? (
              <GlassCard>
                <Text style={styles.metaBadge}>{aiResult.verificationNotice}</Text>
                <RichAiMessageText content={aiResult.response} />
              </GlassCard>
            ) : null}
          </View>
        ) : null}

        {tab === 'safety' && workspace ? (
          <View style={styles.sectionGap}>
            <GlassCard>
              <SectionTitle title="Community Rules & Privacy" />
              {workspace.rules.map((r, i) => (
                <Text key={i} style={styles.bodyText}>• {r}</Text>
              ))}
              <View style={styles.switchRow}>
                <Text style={styles.bodyText}>Participate in Community</Text>
                <Switch
                  value={workspace.profile.optedIn}
                  onValueChange={async (val) => {
                    await akatsukiService.updatePrivacy({ optedIn: val });
                    await loadWorkspace();
                  }}
                />
              </View>
            </GlassCard>

            <GlassCard>
              <SectionTitle title="Notifications" />
              {workspace.notifications.length === 0 ? (
                <Text style={styles.metaText}>No community notifications yet.</Text>
              ) : (
                workspace.notifications.map((n) => (
                  <Pressable
                    key={n.id}
                    onPress={async () => {
                      await akatsukiService.markNotificationRead(n.id);
                      await loadWorkspace();
                    }}
                    style={styles.commentBox}
                  >
                    <Text style={styles.cardTitle}>
                      {n.title} {n.read ? '' : '• NEW'}
                    </Text>
                    <Text style={styles.bodyText}>{n.message}</Text>
                  </Pressable>
                ))
              )}
            </GlassCard>

            <GlassCard>
              <SectionTitle title="Moderation Queue" />
              {workspace.moderationQueue.length === 0 ? (
                <Text style={styles.metaText}>No pending reports.</Text>
              ) : (
                workspace.moderationQueue.map((rep) => (
                  <View key={rep.id} style={styles.commentBox}>
                    <Text style={styles.metaBadge}>
                      {rep.targetType.toUpperCase()} • {rep.targetAlias} • {rep.status.toUpperCase()}
                    </Text>
                    <Text style={styles.bodyText}>{rep.reason}</Text>
                    {rep.status === 'pending' ? (
                      <View style={styles.rowActions}>
                        <SecondaryButton
                          title="Approve"
                          onPress={async () => {
                            await akatsukiService.moderateReport(rep.id, 'approved');
                            await loadWorkspace();
                          }}
                        />
                        <PrimaryButton
                          title="Remove"
                          onPress={async () => {
                            await akatsukiService.moderateReport(rep.id, 'removed');
                            await loadWorkspace();
                          }}
                        />
                      </View>
                    ) : null}
                  </View>
                ))
              )}
            </GlassCard>
          </View>
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
    paddingVertical: 8,
  },
  tabScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(24, 20, 36, 0.75)',
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  tabPillActive: {
    backgroundColor: THEME.colors.crimson,
    borderColor: THEME.colors.crimsonGlow,
  },
  tabText: {
    fontSize: 13,
    fontFamily: 'Rajdhani_600SemiBold',
    color: THEME.colors.textSecondary,
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  sectionGap: {
    gap: 14,
  },
  input: {
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: THEME.colors.textPrimary,
    backgroundColor: 'rgba(12, 10, 18, 0.85)',
    fontSize: 14,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: 'rgba(18, 15, 27, 0.8)',
  },
  chipActive: {
    borderColor: THEME.colors.purpleGlow,
    backgroundColor: 'rgba(129, 43, 219, 0.25)',
  },
  chipText: {
    fontSize: 12,
    color: THEME.colors.textPrimary,
  },
  rowActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    flexWrap: 'wrap',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  metaBadge: {
    fontSize: 11,
    color: THEME.colors.purpleGlow,
    fontFamily: 'Rajdhani_700Bold',
    letterSpacing: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontFamily: 'Rajdhani_700Bold',
    color: THEME.colors.textPrimary,
    marginBottom: 4,
  },
  bodyText: {
    fontSize: 14,
    color: THEME.colors.textSecondary,
    lineHeight: 20,
  },
  bold: {
    color: THEME.colors.textPrimary,
    fontWeight: '700',
  },
  pinnedText: {
    marginTop: 6,
    fontSize: 12,
    color: THEME.colors.crimsonGlow,
  },
  metaText: {
    marginTop: 4,
    fontSize: 12,
    color: THEME.colors.textMuted,
  },
  codeBox: {
    marginTop: 8,
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#0A0812',
    borderWidth: 1,
    borderColor: 'rgba(129, 43, 219, 0.3)',
  },
  codeText: {
    fontFamily: 'monospace',
    fontSize: 12,
    color: '#E9D5FF',
  },
  commentBox: {
    marginTop: 8,
    padding: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(18, 15, 27, 0.7)',
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  commentAuthor: {
    fontSize: 11,
    color: THEME.colors.purpleGlow,
    fontWeight: '700',
  },
  commentRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    alignItems: 'center',
  },
  switchRow: {
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
