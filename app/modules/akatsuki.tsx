import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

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
import { InnovationHubTab } from '@/components/akatsuki/InnovationHubTab';
import { SafetyNotificationsPanel } from '@/components/akatsuki/SafetyNotificationsPanel';
import {
  akatsukiService,
  type AkatsukiWorkspace,
  type PostType,
  type ProjectCategory,
} from '@/services/api/akatsukiService';

type CommunityTab = 'home' | 'rooms' | 'innovation' | 'projects' | 'groups' | 'network' | 'ai' | 'safety';

const POST_TYPES: { id: PostType | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'explanation', label: 'Explanation' },
  { id: 'notes', label: 'Notes' },
  { id: 'code', label: 'Code' },
  { id: 'robotics', label: 'Robotics' },
  { id: 'science', label: 'Science' },
  { id: 'question', label: 'Question' },
  { id: 'equation', label: 'Equation' },
  { id: 'project_demo', label: 'Project Demo' },
  { id: 'quiz', label: 'Quiz' },
  { id: 'poll', label: 'Poll' },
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
  const [refreshing, setRefreshing] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  // Filters
  const [roomFilter, setRoomFilter] = useState<string>('all');
  const [postTypeFilter, setPostTypeFilter] = useState<PostType | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<'latest' | 'popular'>('latest');
  const [feedCategory, setFeedCategory] = useState<'for_you' | 'following' | 'trending' | 'latest' | 'unanswered' | 'my_subjects' | 'saved'>('for_you');

  // Post Composer
  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postCode, setPostCode] = useState('');
  const [postImageUrl, setPostImageUrl] = useState('');
  const [postType, setPostType] = useState<PostType>('explanation');
  const [postRoom, setPostRoom] = useState('math-academy');
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState('');
  const [quizQuestion, setQuizQuestion] = useState('');
  const [quizOptions, setQuizOptions] = useState('');
  const [quizCorrectIndex, setQuizCorrectIndex] = useState('0');

  // Comments
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState('');

  // Project Composer
  const [projTitle, setProjTitle] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projCat, setProjCat] = useState<ProjectCategory>('coding');
  const [projTech, setProjTech] = useState('');
  const [projObj, setProjObj] = useState('');

  // Study Group Composer
  const [groupName, setGroupName] = useState('');
  const [groupMission, setGroupMission] = useState('');
  const [groupDescription, setGroupDescription] = useState('');
  const [groupVisibility, setGroupVisibility] = useState<'public' | 'invitation'>('public');
  const [groupApproval, setGroupApproval] = useState(false);
  const groupRoom = 'cs-academy';

  // AI Assistant
  const [aiMode, setAiMode] = useState<'explain' | 'summarize' | 'code_help' | 'review_accuracy'>('explain');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiResult, setAiResult] = useState<{ verificationNotice: string; response: string } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [profileUsername, setProfileUsername] = useState('');
  const [profileBio, setProfileBio] = useState('');
  const [profileInterests, setProfileInterests] = useState('');
  const [profileAvatar, setProfileAvatar] = useState('');
  const [profileVisibility, setProfileVisibility] = useState<'public' | 'friends' | 'private'>('public');
  const [networkSearch, setNetworkSearch] = useState('');
  const [networkProfiles, setNetworkProfiles] = useState<import('@/services/api/akatsukiService').CommunityProfile[]>([]);
  const [friendRequests, setFriendRequests] = useState<{ incoming: import('@/services/api/akatsukiService').CommunityProfile[]; outgoing: import('@/services/api/akatsukiService').CommunityProfile[] }>({ incoming: [], outgoing: [] });

  const loadWorkspace = useCallback(async () => {
    try {
      setErrorText(null);
      const data = await akatsukiService.getWorkspace({
        roomId: roomFilter,
        postType: postTypeFilter,
        query: searchQuery,
        sort: sortMode,
        category: feedCategory,
      });
      setWorkspace(data);
      setProfileUsername(data.profile.username ?? data.profile.pseudonymousAlias);
      setProfileBio(data.profile.bio ?? '');
      setProfileInterests((data.profile.learningInterests ?? []).join(', '));
      setProfileAvatar(data.profile.avatarUrl ?? '');
      setProfileVisibility(data.profile.visibility ?? 'public');
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to load Akatsuki Community.');
    } finally {
      setLoading(false);
    }
  }, [postTypeFilter, roomFilter, searchQuery, sortMode, feedCategory]);

  useEffect(() => {
    let active = true;
    akatsukiService
      .getWorkspace({
        roomId: roomFilter,
        postType: postTypeFilter,
        query: searchQuery,
        sort: sortMode,
        category: feedCategory,
      })
      .then((data) => {
        if (!active) return;
        setWorkspace(data);
        setErrorText(null);
        setLoading(false);
        setProfileUsername(data.profile.username ?? data.profile.pseudonymousAlias);
        setProfileBio(data.profile.bio ?? '');
        setProfileInterests((data.profile.learningInterests ?? []).join(', '));
        setProfileAvatar(data.profile.avatarUrl ?? '');
        setProfileVisibility(data.profile.visibility ?? 'public');
      })
      .catch((err) => {
        if (!active) return;
        setErrorText(err instanceof Error ? err.message : 'Unable to load Akatsuki Community.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [postTypeFilter, roomFilter, searchQuery, sortMode, feedCategory]);

  useEffect(() => {
    if (tab !== 'network') return;
    akatsukiService.getFriendRequests()
      .then(setFriendRequests)
      .catch((err) => setErrorText(err instanceof Error ? err.message : 'Unable to load friend requests.'));
  }, [tab]);

  const handleSavePost = async () => {
    if (!postTitle.trim() || !postContent.trim()) return;
    setErrorText(null);
    try {
      if (editingPostId) {
        await akatsukiService.updatePost(editingPostId, {
          title: postTitle,
          content: postContent,
          codeSnippet: postCode,
          imageUrl: postImageUrl,
          poll: postType === 'poll' && pollQuestion.trim() && pollOptions.trim()
            ? { question: pollQuestion, options: pollOptions.split('|').map((option) => option.trim()).filter(Boolean) }
            : undefined,
          quiz: postType === 'quiz' && quizQuestion.trim() && quizOptions.trim()
            ? { question: quizQuestion, options: quizOptions.split('|').map((option) => option.trim()).filter(Boolean), correctIndex: Math.max(0, Number(quizCorrectIndex) || 0) }
            : undefined,
        });
        setEditingPostId(null);
      } else {
        await akatsukiService.createPost({
          roomId: postRoom,
          postType,
          title: postTitle,
          content: postContent,
          codeSnippet: postCode,
          imageUrl: postImageUrl,
          poll: postType === 'poll' && pollQuestion.trim() && pollOptions.trim()
            ? { question: pollQuestion, options: pollOptions.split('|').map((option) => option.trim()).filter(Boolean) }
            : undefined,
          quiz: postType === 'quiz' && quizQuestion.trim() && quizOptions.trim()
            ? { question: quizQuestion, options: quizOptions.split('|').map((option) => option.trim()).filter(Boolean), correctIndex: Math.max(0, Number(quizCorrectIndex) || 0) }
            : undefined,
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
        description: groupDescription,
        subject: 'Computer Science',
        category: 'coding',
        visibility: groupVisibility,
        requiresApproval: groupApproval,
        goal: groupMission,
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

  const handleSearchProfiles = async (query: string) => {
    setNetworkSearch(query);
    try {
      const result = await akatsukiService.searchProfiles(query);
      setNetworkProfiles(result.profiles);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to search community profiles.');
    }
  };

  const handleSaveCommunityProfile = async () => {
    setErrorText(null);
    try {
      await akatsukiService.updateProfile({
        username: profileUsername,
        avatarUrl: profileAvatar,
        bio: profileBio,
        learningInterests: profileInterests.split(',').map((item) => item.trim()).filter(Boolean),
        visibility: profileVisibility,
      });
      await loadWorkspace();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to update community profile.');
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
              { id: 'innovation', label: 'Innovation Hub', icon: 'bulb-outline' },
              { id: 'projects', label: 'Projects', icon: 'rocket-outline' },
              { id: 'groups', label: 'Groups', icon: 'people-outline' },
              { id: 'network', label: 'Network', icon: 'person-add-outline' },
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

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={THEME.colors.burgundy}
            onRefresh={async () => {
              setRefreshing(true);
              await loadWorkspace();
              setRefreshing(false);
            }}
          />
        }
      >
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
                  {([
                    ['for_you', 'For You'], ['following', 'Following'], ['trending', 'Trending'], ['latest', 'Latest'],
                    ['unanswered', 'Unanswered'], ['my_subjects', 'My Subjects'], ['saved', 'Saved']
                  ] as const).map(([id, label]) => (
                    <Pressable key={id} onPress={() => setFeedCategory(id)} style={[styles.chip, feedCategory === id && styles.chipActive]}>
                      <Text style={styles.chipText}>{label}</Text>
                    </Pressable>
                  ))}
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
                <TextInput
                  value={postImageUrl}
                  onChangeText={setPostImageUrl}
                  placeholder="Optional HTTPS educational image URL"
                  placeholderTextColor={THEME.colors.textMuted}
                  style={[styles.input, { marginTop: 8 }]}
                />
                {postType === 'poll' ? (
                  <View style={{ marginTop: 8 }}>
                    <TextInput value={pollQuestion} onChangeText={setPollQuestion} placeholder="Poll question" placeholderTextColor={THEME.colors.textMuted} style={styles.input} />
                    <TextInput value={pollOptions} onChangeText={setPollOptions} placeholder="Options separated by |" placeholderTextColor={THEME.colors.textMuted} style={[styles.input, { marginTop: 8 }]} />
                  </View>
                ) : null}
                {postType === 'quiz' ? (
                  <View style={{ marginTop: 8 }}>
                    <TextInput value={quizQuestion} onChangeText={setQuizQuestion} placeholder="Quiz question" placeholderTextColor={THEME.colors.textMuted} style={styles.input} />
                    <TextInput value={quizOptions} onChangeText={setQuizOptions} placeholder="Answer options separated by |" placeholderTextColor={THEME.colors.textMuted} style={[styles.input, { marginTop: 8 }]} />
                    <TextInput value={quizCorrectIndex} onChangeText={setQuizCorrectIndex} placeholder="Correct option number (0-based)" placeholderTextColor={THEME.colors.textMuted} keyboardType="number-pad" style={[styles.input, { marginTop: 8 }]} />
                  </View>
                ) : null}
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
                  {post.imageUrl ? (
                    <Image
                      source={{ uri: post.imageUrl }}
                      resizeMode="cover"
                      style={{ width: '100%', height: 220, borderRadius: 12, marginTop: 10 }}
                    />
                  ) : null}
                  {post.codeSnippet ? (
                    <View style={styles.codeBox}>
                      <Text style={styles.codeText}>{post.codeSnippet}</Text>
                    </View>
                  ) : null}
                  <View style={[styles.rowActions, { marginTop: 8 }]}>
                    <SecondaryButton
                      title="AI Summary"
                      onPress={async () => {
                        try {
                          const result = await akatsukiService.runAiAssistant('summarize', `Summarize this educational post. ${post.title}\n${post.content}`);
                          setAiResult({ verificationNotice: result.verificationNotice, response: result.response });
                          setTab('ai');
                        } catch (err) {
                          setErrorText(err instanceof Error ? err.message : 'AI summary failed.');
                        }
                      }}
                    />
                    <SecondaryButton
                      title="Simplify"
                      onPress={async () => {
                        try {
                          const result = await akatsukiService.runAiAssistant('explain', `Explain this educational post in simpler terms. ${post.title}\n${post.content}`);
                          setAiResult({ verificationNotice: result.verificationNotice, response: result.response });
                          setTab('ai');
                        } catch (err) {
                          setErrorText(err instanceof Error ? err.message : 'AI explanation failed.');
                        }
                      }}
                    />
                  </View>
                  {post.poll ? (
                    <View style={{ marginTop: 10 }}>
                      <Text style={styles.cardTitle}>{post.poll.question}</Text>
                      {post.poll.options.map((option, index) => (
                        <SecondaryButton
                          key={`${option}-${index}`}
                          title={`${option} (${post.poll?.votes[String(index)] ?? 0})`}
                          onPress={async () => {
                            await akatsukiService.votePoll(post.id, index);
                            await loadWorkspace();
                          }}
                          style={{ marginTop: 6 }}
                        />
                      ))}
                    </View>
                  ) : null}
                  {post.quiz ? (
                    <View style={{ marginTop: 10 }}>
                      <Text style={styles.cardTitle}>{post.quiz.question}</Text>
                      {post.quiz.options.map((option, index) => (
                        <SecondaryButton
                          key={`${option}-${index}`}
                          title={`${option}${post.quiz?.hasAnswered ? ` (${post.quiz.results?.[String(index)] ?? 0})` : ''}`}
                          onPress={async () => {
                            const result = await akatsukiService.answerQuiz(post.id, index);
                            setErrorText(result.correct ? 'Correct answer.' : 'Not quite — review the explanation.');
                            await loadWorkspace();
                          }}
                          style={{ marginTop: 6 }}
                        />
                      ))}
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
                    <SecondaryButton
                      title={`Appreciate (${post.reactions.appreciation ?? 0})`}
                      onPress={async () => {
                        await akatsukiService.reactToPost(post.id, 'appreciation');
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
                      <Text style={styles.commentAuthor}>{c.authorAlias}{c.acceptedAnswer ? ' • Accepted Answer' : ''}</Text>
                      {editingCommentId === c.id ? (
                        <View>
                          <TextInput
                            value={editingCommentText}
                            onChangeText={setEditingCommentText}
                            multiline
                            style={styles.input}
                            placeholder="Edit your comment"
                            placeholderTextColor={THEME.colors.textMuted}
                          />
                          <View style={styles.rowActions}>
                            <PrimaryButton title="Save" onPress={async () => {
                              await akatsukiService.updateComment(c.id, editingCommentText);
                              setEditingCommentId(null);
                              setEditingCommentText('');
                              await loadWorkspace();
                            }} />
                            <SecondaryButton title="Cancel" onPress={() => { setEditingCommentId(null); setEditingCommentText(''); }} />
                          </View>
                        </View>
                      ) : <Text style={styles.bodyText}>{c.content}</Text>}
                      {c.parentId ? <Text style={styles.metaText}>Reply</Text> : null}
                      <View style={styles.rowActions}>
                        <SecondaryButton
                          title={`Appreciate (${c.reactions?.appreciation ?? 0})`}
                          onPress={async () => {
                            await akatsukiService.reactToComment(c.id);
                            await loadWorkspace();
                          }}
                        />
                        {post.isOwner && post.postType === 'question' ? (
                          <SecondaryButton title="Accept" onPress={async () => {
                            await akatsukiService.acceptCommentAnswer(post.id, c.id);
                            await loadWorkspace();
                          }} />
                        ) : null}
                        {c.isOwner ? (
                          <>
                            <SecondaryButton title="Edit" onPress={() => { setEditingCommentId(c.id); setEditingCommentText(c.content); }} />
                            <SecondaryButton title="Delete" onPress={async () => {
                              await akatsukiService.deleteComment(c.id);
                              await loadWorkspace();
                            }} />
                          </>
                        ) : null}
                        <SecondaryButton
                          title="Reply"
                          onPress={() => setCommentInputs((prev) => ({ ...prev, [`${post.id}:${c.id}`]: prev[`${post.id}:${c.id}`] ?? '' }))}
                        />
                      </View>
                      <View style={styles.commentRow}>
                        <TextInput
                          value={commentInputs[`${post.id}:${c.id}`] ?? ''}
                          onChangeText={(txt) => setCommentInputs((prev) => ({ ...prev, [`${post.id}:${c.id}`]: txt }))}
                          placeholder="Write a reply..."
                          placeholderTextColor={THEME.colors.textMuted}
                          style={[styles.input, { flex: 1 }]}
                        />
                        <PrimaryButton title="Send" onPress={async () => {
                          const val = (commentInputs[`${post.id}:${c.id}`] ?? '').trim();
                          if (!val) return;
                          await akatsukiService.addPostComment(post.id, val, c.id);
                          setCommentInputs((prev) => ({ ...prev, [`${post.id}:${c.id}`]: '' }));
                          await loadWorkspace();
                        }} />
                      </View>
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
            <SectionTitle title="14 Learning Discussion Rooms" />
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

        {tab === 'innovation' ? <InnovationHubTab /> : null}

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
              <TextInput
                value={groupDescription}
                onChangeText={setGroupDescription}
                placeholder="Group description and learning rules"
                placeholderTextColor={THEME.colors.textMuted}
                multiline
                style={[styles.input, { marginTop: 8, minHeight: 72 }]}
              />
              <View style={styles.rowActions}>
                <SecondaryButton
                  title={groupVisibility === 'public' ? 'Public Group' : 'Invitation Only'}
                  onPress={() => setGroupVisibility((value) => value === 'public' ? 'invitation' : 'public')}
                />
                <SecondaryButton
                  title={groupApproval ? 'Approval Required' : 'Open Membership'}
                  onPress={() => setGroupApproval((value) => !value)}
                />
              </View>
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
                  {g.description ? <Text style={styles.bodyText}>{g.description}</Text> : null}
                  {g.goal ? <Text style={styles.metaText}>Goal: {g.goal} • {g.goalProgress ?? 0}/{g.goalTarget ?? g.targetCount}</Text> : null}
                  {g.schedule ? <Text style={styles.metaText}>Schedule: {g.schedule}</Text> : null}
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
                    <SecondaryButton
                      title="Leave"
                      onPress={async () => {
                        await akatsukiService.leaveStudyGroup(g.id);
                        await loadWorkspace();
                      }}
                    />
                    {g.isOwner ? (
                      <SecondaryButton
                        title="Delete"
                        onPress={async () => {
                          await akatsukiService.deleteStudyGroup(g.id);
                          await loadWorkspace();
                        }}
                      />
                    ) : null}
                  </View>
                </GlassCard>
              ))
            )}
          </View>
        ) : null}
        {tab === 'network' ? (
          <View style={styles.sectionGap}>
            <GlowingCard variant="crimson">
              <SectionTitle title="Community Profile" />
              <TextInput value={profileUsername} onChangeText={setProfileUsername} placeholder="Community username" placeholderTextColor={THEME.colors.textMuted} style={styles.input} />
              <TextInput value={profileAvatar} onChangeText={setProfileAvatar} placeholder="HTTPS avatar URL (optional)" placeholderTextColor={THEME.colors.textMuted} style={[styles.input, { marginTop: 8 }]} />
              <TextInput value={profileBio} onChangeText={setProfileBio} placeholder="Educational bio" placeholderTextColor={THEME.colors.textMuted} multiline style={[styles.input, { minHeight: 72, marginTop: 8 }]} />
              <TextInput value={profileInterests} onChangeText={setProfileInterests} placeholder="Learning interests (comma separated)" placeholderTextColor={THEME.colors.textMuted} style={[styles.input, { marginTop: 8 }]} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                <View style={styles.chipRow}>
                  {(['public', 'friends', 'private'] as const).map((visibility) => (
                    <Pressable key={visibility} onPress={() => setProfileVisibility(visibility)} style={[styles.chip, profileVisibility === visibility && styles.chipActive]}>
                      <Text style={styles.chipText}>{visibility[0].toUpperCase() + visibility.slice(1)}</Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
              <View style={{ marginTop: 10 }}>
                <PrimaryButton title="Save Community Profile" onPress={() => void handleSaveCommunityProfile()} />
              </View>
            </GlowingCard>

            <GlassCard>
              <SectionTitle title="Friend Requests" />
              {friendRequests.incoming.length === 0 ? (
                <Text style={styles.metaText}>No incoming friend requests.</Text>
              ) : friendRequests.incoming.map((profile) => (
                <View key={profile.username} style={{ marginTop: 8 }}>
                  <Text style={styles.cardTitle}>@{profile.username}</Text>
                  <View style={styles.rowActions}>
                    <PrimaryButton title="Accept" onPress={async () => {
                      await akatsukiService.acceptFriendRequest(profile.username);
                      setFriendRequests((current) => ({ ...current, incoming: current.incoming.filter((item) => item.username !== profile.username) }));
                    }} style={{ flex: 1 }} />
                    <SecondaryButton title="Reject" onPress={async () => {
                      await akatsukiService.rejectFriendRequest(profile.username);
                      setFriendRequests((current) => ({ ...current, incoming: current.incoming.filter((item) => item.username !== profile.username) }));
                    }} />
                  </View>
                </View>
              ))}
              {friendRequests.outgoing.length > 0 ? <Text style={[styles.metaText, { marginTop: 10 }]}>Outgoing: {friendRequests.outgoing.map((profile) => `@${profile.username}`).join(', ')}</Text> : null}
            </GlassCard>

            <GlassCard>
              <SectionTitle title="Find Shinobi Students" />
              <TextInput
                value={networkSearch}
                onChangeText={(value) => void handleSearchProfiles(value)}
                placeholder="Search pseudonymous username..."
                placeholderTextColor={THEME.colors.textMuted}
                style={styles.input}
              />
              {networkProfiles.length === 0 ? (
                <EmptyState title="No Students Found" description="Search by community username or alias." />
              ) : networkProfiles.map((profile) => (
                <View key={profile.username} style={{ marginTop: 10, borderTopWidth: 1, borderTopColor: THEME.colors.surfaceElevated, paddingTop: 10 }}>
                  <Text style={styles.cardTitle}>@{profile.username}</Text>
                  <Text style={styles.metaText}>{profile.pseudonymousAlias}</Text>
                  {profile.bio ? <Text style={styles.bodyText}>{profile.bio}</Text> : null}
                  {profile.learningInterests?.length ? <Text style={styles.metaText}>Interests: {profile.learningInterests.join(', ')}</Text> : null}
                  <View style={styles.rowActions}>
                    <PrimaryButton title="Friend" onPress={async () => {
                      try { await akatsukiService.sendFriendRequest(profile.username); await loadWorkspace(); }
                      catch (err) { setErrorText(err instanceof Error ? err.message : 'Unable to send request.'); }
                    }} style={{ flex: 1 }} />
                    <SecondaryButton title="Follow" onPress={async () => {
                      try { await akatsukiService.followProfile(profile.username); await loadWorkspace(); }
                      catch (err) { setErrorText(err instanceof Error ? err.message : 'Unable to follow student.'); }
                    }} />
                    <SecondaryButton title="Block" onPress={async () => {
                      try { await akatsukiService.blockProfile(profile.username); await handleSearchProfiles(networkSearch); }
                      catch (err) { setErrorText(err instanceof Error ? err.message : 'Unable to block student.'); }
                    }} />
                  </View>
                </View>
              ))}
            </GlassCard>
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
            <SafetyNotificationsPanel />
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
