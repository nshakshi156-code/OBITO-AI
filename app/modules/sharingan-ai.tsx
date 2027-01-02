import React, { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Animated, { FadeInUp } from 'react-native-reanimated';

import {
  AbstractSharinganSymbol,
  KamuiCinematicBackground,
  LoadingAnimation,
} from '@/components/animations';
import { GlassCard } from '@/components/cards';
import {
  ErrorMessage,
  IconButton,
  RichAiMessageText,
  ScreenContainer,
} from '@/components/common';
import { SharinganHistoryView } from '@/components/sharingan/SharinganHistoryView';
import { SharinganHomeView } from '@/components/sharingan/SharinganHomeView';
import { SharinganToolsView } from '@/components/sharingan/SharinganToolsView';
import { SharinganVoiceView } from '@/components/sharingan/SharinganVoiceView';
import { AdvancedVisualStudio } from '@/components/sharingan/AdvancedVisualStudio';
import { InteractiveReferenceBoard } from '@/components/sharingan/InteractiveReferenceBoard';
import { SharinganVisualClassroom } from '@/components/sharingan/SharinganVisualClassroom';
import { SharinganVisualLabPanel } from '@/components/sharingan/SharinganVisualLabPanel';
import { THEME } from '@/constants/theme';
import {
  aiService,
  type AiChatMessage,
  type AiConversation,
  type AiStatusResponse,
  type LearningMode,
  type StudyTool,
} from '@/services/api/aiService';
import { useAppStore } from '@/stores/useAppStore';

type SharinganView = 'home' | 'chat' | 'voice' | 'visual' | 'tools' | 'history';

const VIEW_TABS: { key: SharinganView; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'home', label: 'Home', icon: 'planet-outline' },
  { key: 'chat', label: 'Chat', icon: 'chatbubble-ellipses-outline' },
  { key: 'voice', label: 'Voice', icon: 'mic-outline' },
  { key: 'visual', label: 'Visual', icon: 'easel-outline' },
  { key: 'tools', label: 'Tools', icon: 'sparkles-outline' },
  { key: 'history', label: 'History', icon: 'time-outline' },
];

const LEARNING_MODES: { key: LearningMode; label: string }[] = [
  { key: 'simple', label: 'Simple' },
  { key: 'detailed', label: 'Detailed' },
  { key: 'step_by_step', label: 'Step-by-Step' },
  { key: 'exam', label: 'Exam' },
  { key: 'revision', label: 'Revision' },
  { key: 'visual', label: 'Visual' },
];

const LANGUAGES = ['English', 'Tamil', 'Hindi', 'Telugu'] as const;

export default function SharinganAIScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ topic?: string }>();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const msgCounterRef = useRef(0);

  const student = useAppStore((s) => s.student);
  const onboarding = useAppStore((s) => s.onboarding);
  const savedExplanations = useAppStore((s) => s.savedExplanations);
  const saveExplanation = useAppStore((s) => s.saveExplanation);
  const removeSavedExplanation = useAppStore((s) => s.removeSavedExplanation);

  const initialTopic = typeof params.topic === 'string' ? params.topic : '';
  const [activeView, setActiveView] = useState<SharinganView>(initialTopic ? 'chat' : 'home');
  const [aiStatus, setAiStatus] = useState<AiStatusResponse | null>(null);
  const [mode, setMode] = useState<LearningMode>('simple');
  const [selectedTool, setSelectedTool] = useState<StudyTool | undefined>(undefined);
  const [language, setLanguage] = useState<string>(onboarding?.preferredLanguage || 'English');
  const [subject, setSubject] = useState<string>(onboarding?.subjects?.[0] || 'General');

  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [input, setInput] = useState(initialTopic);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [lastFailedPayload, setLastFailedPayload] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [imageAttachment, setImageAttachment] = useState<{
    name: string;
    base64: string;
    mimeType: string;
  } | null>(null);
  const [docAttachment, setDocAttachment] = useState<{
    name: string;
    text: string;
  } | null>(null);

  const [conversations, setConversations] = useState<AiConversation[]>([]);
  const [historySearch, setHistorySearch] = useState('');
  const [langModalVisible, setLangModalVisible] = useState(false);

  const loadHistory = useCallback(async (q?: string) => {
    try {
      const res = await aiService.listConversations(q);
      setConversations(res.conversations);
    } catch {
      setConversations([]);
    }
  }, []);

  useEffect(() => {
    aiService.getStatus().then(setAiStatus).catch(() => setAiStatus(null));
    aiService
      .listConversations()
      .then((res) => setConversations(res.conversations))
      .catch(() => setConversations([]));
  }, []);

  const handleCopyText = async (text: string, id?: string) => {
    await Clipboard.setStringAsync(text);
    if (id) {
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
    }
  };

  const handleNewConversation = () => {
    setConversationId(undefined);
    setMessages([]);
    setErrorMsg('');
    setActiveView('chat');
  };

  const handleSelectConversation = async (conv: AiConversation) => {
    setConversationId(conv.id);
    setLanguage(conv.language || 'English');
    setSubject(conv.subject || 'General');
    setActiveView('chat');
    try {
      const res = await aiService.getMessages(conv.id);
      setMessages(res.messages);
    } catch {
      setErrorMsg('Unable to load conversation messages.');
    }
  };

  const handleRenameConversation = async (id: string, title: string) => {
    try {
      await aiService.renameConversation(id, title);
      await loadHistory(historySearch);
    } catch {
      setErrorMsg('Unable to rename conversation.');
    }
  };

  const handleDeleteConversation = async (id: string) => {
    try {
      await aiService.deleteConversation(id);
      if (conversationId === id) {
        setConversationId(undefined);
        setMessages([]);
      }
      await loadHistory(historySearch);
    } catch {
      setErrorMsg('Unable to delete conversation.');
    }
  };

  const handlePickImage = async () => {
    setErrorMsg('');
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        base64: true,
        quality: 0.7,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        if (!asset.base64) {
          setErrorMsg('Could not read image data. Please try another image.');
          return;
        }
        setImageAttachment({
          name: asset.fileName || 'question-image.jpg',
          base64: asset.base64,
          mimeType: asset.mimeType || 'image/jpeg',
        });
        setActiveView('chat');
      }
    } catch {
      setErrorMsg('Unable to open image picker.');
    }
  };

  const handlePickDocument = async () => {
    setErrorMsg('');
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'text/plain', 'text/markdown', 'text/csv'],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        const uploaded = await aiService.uploadDocument({
          uri: asset.uri,
          name: asset.name,
          mimeType: asset.mimeType,
          webFile: (asset as unknown as { file?: File }).file,
        });
        setDocAttachment({
          name: uploaded.documentName,
          text: uploaded.documentText,
        });
        setActiveView('chat');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Document upload failed.');
    }
  };

  const handleSend = async (overrideMessage?: string) => {
    const text = (overrideMessage ?? input).trim();
    if (!text && !imageAttachment && !docAttachment) return;

    const finalPrompt =
      text ||
      (imageAttachment
        ? 'Please extract the question from this image and explain the solution.'
        : `Please summarize and explain key concepts from ${docAttachment?.name}.`);

    setActiveView('chat');
    setErrorMsg('');
    setLastFailedPayload(null);

    msgCounterRef.current += 1;
    const userMsg: AiChatMessage = {
      id: `local-u-${msgCounterRef.current}`,
      role: 'user',
      content: finalPrompt,
      attachmentName: docAttachment?.name || imageAttachment?.name || null,
      attachmentType: docAttachment ? 'document' : imageAttachment ? 'image' : null,
      learningMode: mode,
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!overrideMessage) setInput('');
    setSending(true);

    try {
      const res = await aiService.sendChat({
        conversationId,
        message: finalPrompt,
        mode,
        language,
        subject,
        tool: selectedTool,
        imageBase64: imageAttachment?.base64,
        imageMimeType: imageAttachment?.mimeType,
        documentText: docAttachment?.text,
        documentName: docAttachment?.name,
        history: messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        student: onboarding ?? undefined,
      });

      if (res.conversationId) {
        setConversationId(res.conversationId);
        void loadHistory(historySearch);
      }

      setImageAttachment(null);
      setDocAttachment(null);

      msgCounterRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `local-a-${msgCounterRef.current}`,
          role: 'assistant',
          content: res.reply,
          learningMode: res.mode,
        },
      ]);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (err) {
      setLastFailedPayload(finalPrompt);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Sharingan AI could not respond. Please retry.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleRegenerate = (assistantIndex: number) => {
    for (let i = assistantIndex - 1; i >= 0; i -= 1) {
      if (messages[i]?.role === 'user') {
        void handleSend(messages[i].content);
        return;
      }
    }
  };

  return (
    <ScreenContainer padded={false}>
      <KamuiCinematicBackground atmosphere="study" />

      {/* Top Header */}
      <View style={styles.header}>
        <IconButton
          icon="chevron-back"
          variant="glass"
          accessibilityLabel="Back"
          onPress={() => router.back()}
        />

        <View style={styles.headerBrand}>
          <AbstractSharinganSymbol size={34} />
          <View>
            <Text style={styles.headerTitle}>SHARINGAN AI</Text>
            <Text style={styles.headerSub}>Personal AI Sensei</Text>
          </View>
        </View>

        <Pressable
          onPress={() => setLangModalVisible(true)}
          style={styles.langPill}
          accessibilityLabel="Change response language"
        >
          <Ionicons name="language-outline" size={14} color={THEME.colors.purpleGlow} />
          <Text style={styles.langText}>{language}</Text>
        </Pressable>
      </View>

      {/* 5-Screen Switcher */}
      <View style={styles.switcherBar}>
        {VIEW_TABS.map((tab) => {
          const active = activeView === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setActiveView(tab.key)}
              style={[styles.switchTab, active && styles.switchTabActive]}
            >
              <Ionicons
                name={tab.icon}
                size={15}
                color={active ? THEME.colors.textPrimary : THEME.colors.silverMuted}
              />
              <Text style={[styles.switchText, active && styles.switchTextActive]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Screen 1: AI HOME */}
      {activeView === 'home' ? (
        <SharinganHomeView
          studentName={student.fullName}
          subjects={onboarding?.subjects ?? []}
          conversations={conversations}
          onAskPrompt={(prompt) => void handleSend(prompt)}
          onScanImage={() => void handlePickImage()}
          onOpenVoice={() => setActiveView('voice')}
          onSummarizeDocument={() => void handlePickDocument()}
          onOpenVisual={() => setActiveView('visual')}
          onSelectConversation={(conv) => void handleSelectConversation(conv)}
          onOpenChat={() => setActiveView('chat')}
        />
      ) : null}

      {/* Screen 2: AI CHAT */}
      {activeView === 'chat' ? (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modeStrip}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.pillRow}
            >
              {LEARNING_MODES.map((m) => {
                const active = mode === m.key;
                return (
                  <Pressable
                    key={m.key}
                    onPress={() => setMode(m.key)}
                    style={[styles.modePill, active && styles.modePillActive]}
                  >
                    <Text style={[styles.modeText, active && styles.modeTextActive]}>
                      {m.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <ScrollView
            ref={scrollRef}
            style={styles.flex}
            contentContainerStyle={styles.chatContent}
            keyboardShouldPersistTaps="handled"
          >
            {aiStatus && !aiStatus.configured ? (
              <ErrorMessage
                title="AI Provider Configuration Pending"
                message={`Set ${
                  aiStatus.provider === 'openai' ? 'OPENAI_API_KEY' : 'GEMINI_API_KEY'
                } in backend/.env and restart the backend server to enable live AI responses.`}
              />
            ) : null}

            {messages.length === 0 ? (
              <GlassCard style={styles.emptyChatCard}>
                <Text style={styles.emptyChatTitle}>
                  Welcome, {student.fullName}! What shall we learn today?
                </Text>
                <Text style={styles.emptyChatSub}>
                  Mode: {mode.toUpperCase()} • Language: {language}
                  {selectedTool ? ` • Tool: ${selectedTool}` : ''}
                </Text>
              </GlassCard>
            ) : null}

            {messages.map((msg, idx) => (
              <Animated.View
                key={msg.id}
                entering={FadeInUp.duration(220)}
                style={msg.role === 'user' ? styles.userAlign : styles.aiAlign}
              >
                {msg.role === 'user' ? (
                  <LinearGradient
                    colors={THEME.gradients.dimensional}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.userBubble}
                  >
                    {msg.attachmentName ? (
                      <Text style={styles.attachTag}>📎 {msg.attachmentName}</Text>
                    ) : null}
                    <Text style={styles.userText}>{msg.content}</Text>
                  </LinearGradient>
                ) : (
                  <GlassCard style={styles.aiBubble}>
                    <View style={styles.aiBubbleTop}>
                      <Text style={styles.aiLabel}>SHARINGAN AI</Text>
                      {msg.learningMode ? (
                        <Text style={styles.modeTag}>{msg.learningMode.toUpperCase()}</Text>
                      ) : null}
                    </View>

                    <RichAiMessageText content={msg.content} />

                    <View style={styles.msgActionsRow}>
                      <Pressable
                        onPress={() => void handleCopyText(msg.content, msg.id)}
                        style={styles.msgActionBtn}
                      >
                        <Ionicons name="copy-outline" size={14} color={THEME.colors.silver} />
                        <Text style={styles.msgActionText}>
                          {copiedId === msg.id ? 'Copied ✓' : 'Copy'}
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => handleRegenerate(idx)}
                        style={styles.msgActionBtn}
                      >
                        <Ionicons name="refresh-outline" size={14} color={THEME.colors.purpleGlow} />
                        <Text style={styles.msgActionText}>Regenerate</Text>
                      </Pressable>

                      <Pressable
                        onPress={() =>
                          saveExplanation({
                            title: messages[idx - 1]?.content.slice(0, 48) || 'Saved Explanation',
                            content: msg.content,
                            mode: msg.learningMode || mode,
                          })
                        }
                        style={styles.msgActionBtn}
                      >
                        <Ionicons name="bookmark-outline" size={14} color={THEME.colors.orangeGlow} />
                        <Text style={styles.msgActionText}>Save</Text>
                      </Pressable>
                    </View>
                  </GlassCard>
                )}
              </Animated.View>
            ))}

            {sending ? (
              <GlassCard style={styles.typingCard}>
                <LoadingAnimation size={36} label="Sharingan AI is generating response..." />
              </GlassCard>
            ) : null}

            {errorMsg ? (
              <ErrorMessage
                title="Sharingan AI Error"
                message={errorMsg}
                onRetry={lastFailedPayload ? () => void handleSend(lastFailedPayload) : undefined}
              />
            ) : null}
          </ScrollView>

          {imageAttachment || docAttachment ? (
            <View style={styles.attachmentBar}>
              {imageAttachment ? (
                <View style={styles.attachChip}>
                  <Ionicons name="image-outline" size={14} color={THEME.colors.crimsonGlow} />
                  <Text numberOfLines={1} style={styles.attachChipText}>
                    {imageAttachment.name}
                  </Text>
                  <Pressable onPress={() => setImageAttachment(null)}>
                    <Ionicons name="close-circle" size={16} color={THEME.colors.silverMuted} />
                  </Pressable>
                </View>
              ) : null}
              {docAttachment ? (
                <View style={styles.attachChip}>
                  <Ionicons name="document-text-outline" size={14} color={THEME.colors.purpleGlow} />
                  <Text numberOfLines={1} style={styles.attachChipText}>
                    {docAttachment.name}
                  </Text>
                  <Pressable onPress={() => setDocAttachment(null)}>
                    <Ionicons name="close-circle" size={16} color={THEME.colors.silverMuted} />
                  </Pressable>
                </View>
              ) : null}
            </View>
          ) : null}

          <View style={styles.composerBar}>
            <IconButton
              icon="image-outline"
              variant="glass"
              rounded
              accessibilityLabel="Upload question image"
              onPress={() => void handlePickImage()}
            />
            <IconButton
              icon="document-attach-outline"
              variant="glass"
              rounded
              accessibilityLabel="Upload PDF or document"
              onPress={() => void handlePickDocument()}
            />
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Ask any academic question..."
              placeholderTextColor={THEME.colors.textMuted}
              multiline
              style={styles.composerInput}
            />
            <IconButton
              icon="send"
              variant="crimson"
              rounded
              disabled={sending}
              accessibilityLabel="Send message"
              onPress={() => void handleSend()}
            />
          </View>
        </KeyboardAvoidingView>
      ) : null}

      {/* Screen 3: VOICE ASSISTANT */}
      {activeView === 'voice' ? (
        <SharinganVoiceView language={language} mode={mode} student={onboarding} />
      ) : null}

      {/* Visual Classroom & Interactive AI Lab */}
      {activeView === 'visual' ? (
        <ScrollView style={styles.flex}>
          <AdvancedVisualStudio />
          <SharinganVisualLabPanel />
          <InteractiveReferenceBoard />
          <SharinganVisualClassroom
            subject={subject}
            language={language}
            student={onboarding}
          />
        </ScrollView>
      ) : null}

      {/* Screen 4: AI STUDY TOOLS */}
      {activeView === 'tools' ? (
        <SharinganToolsView
          onSelectTool={(tool, promptPrefix) => {
            setSelectedTool(tool);
            setInput(promptPrefix);
            setActiveView('chat');
          }}
          onScanImage={() => void handlePickImage()}
          onAnalyzeDocument={() => void handlePickDocument()}
        />
      ) : null}

      {/* Screen 5: STUDY HISTORY */}
      {activeView === 'history' ? (
        <SharinganHistoryView
          conversations={conversations}
          savedExplanations={savedExplanations}
          searchQuery={historySearch}
          onSearchChange={(q) => {
            setHistorySearch(q);
            void loadHistory(q);
          }}
          onSelectConversation={(conv) => void handleSelectConversation(conv)}
          onRenameConversation={(id, title) => void handleRenameConversation(id, title)}
          onDeleteConversation={(id) => void handleDeleteConversation(id)}
          onNewConversation={handleNewConversation}
          onCopyText={(text) => void handleCopyText(text)}
          onRemoveSaved={removeSavedExplanation}
        />
      ) : null}

      {/* Language Picker Modal */}
      <Modal visible={langModalVisible} animationType="fade" transparent>
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setLangModalVisible(false)}
            accessibilityLabel="Close language selector"
          />
          <View style={styles.langSheet}>
            <Text style={styles.modalTitle}>Response Language</Text>
            {LANGUAGES.map((lang) => (
              <Pressable
                key={lang}
                onPress={() => {
                  setLanguage(lang);
                  setLangModalVisible(false);
                }}
                style={[styles.langOption, language === lang && styles.langOptionActive]}
              >
                <Text style={styles.langOptionText}>{lang}</Text>
                {language === lang ? (
                  <Ionicons name="checkmark" size={18} color={THEME.colors.crimsonGlow} />
                ) : null}
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: THEME.spacing.md,
    paddingVertical: THEME.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.holographicBorder,
    backgroundColor: 'rgba(8, 7, 13, 0.92)',
    gap: THEME.spacing.sm,
  },
  headerBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
    flex: 1,
  },
  headerTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 15,
    letterSpacing: 1,
  },
  headerSub: {
    color: THEME.colors.crimsonGlow,
    fontFamily: THEME.fonts.navMedium,
    fontSize: 11,
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.purpleMuted,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
  },
  langText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 12,
  },
  switcherBar: {
    flexDirection: 'row',
    paddingHorizontal: THEME.spacing.sm,
    paddingVertical: 8,
    gap: 6,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
    backgroundColor: 'rgba(12, 9, 20, 0.85)',
  },
  switchTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  switchTabActive: {
    backgroundColor: THEME.colors.crimson,
    borderColor: THEME.colors.crimsonGlow,
  },
  switchText: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
  },
  switchTextActive: {
    color: THEME.colors.textPrimary,
  },
  modeStrip: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
    backgroundColor: 'rgba(12, 9, 20, 0.65)',
  },
  pillRow: {
    paddingHorizontal: THEME.spacing.md,
    gap: 8,
  },
  modePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
  },
  modePillActive: {
    backgroundColor: THEME.colors.crimson,
    borderColor: THEME.colors.crimsonGlow,
  },
  modeText: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.nav,
    fontSize: 12,
  },
  modeTextActive: {
    color: THEME.colors.textPrimary,
  },
  chatContent: {
    padding: THEME.spacing.md,
    gap: THEME.spacing.md,
    paddingBottom: THEME.spacing.xl,
  },
  emptyChatCard: {
    borderColor: THEME.colors.purpleBorder,
    gap: 4,
  },
  emptyChatTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 15,
  },
  emptyChatSub: {
    color: THEME.colors.silverMuted,
    fontFamily: THEME.fonts.body,
    fontSize: 12,
  },
  userAlign: {
    alignItems: 'flex-end',
  },
  aiAlign: {
    alignItems: 'flex-start',
  },
  userBubble: {
    maxWidth: '84%',
    borderRadius: THEME.radius.lg,
    padding: THEME.spacing.md,
    gap: 4,
  },
  attachTag: {
    color: THEME.colors.silver,
    fontFamily: THEME.fonts.navMedium,
    fontSize: 11,
  },
  userText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.bodyMedium,
    fontSize: 14,
    lineHeight: 20,
  },
  aiBubble: {
    maxWidth: '94%',
    gap: 8,
  },
  aiBubbleTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: THEME.spacing.md,
  },
  aiLabel: {
    color: THEME.colors.crimsonGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
    letterSpacing: 1,
  },
  modeTag: {
    color: THEME.colors.purpleGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 10,
  },
  msgActionsRow: {
    flexDirection: 'row',
    gap: THEME.spacing.sm,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.border,
  },
  msgActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: THEME.radius.sm,
    backgroundColor: THEME.colors.surfaceElevated,
  },
  msgActionText: {
    color: THEME.colors.silver,
    fontFamily: THEME.fonts.navMedium,
    fontSize: 11,
  },
  typingCard: {
    alignSelf: 'flex-start',
  },
  attachmentBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: THEME.spacing.xs,
    paddingHorizontal: THEME.spacing.md,
    paddingVertical: 6,
    backgroundColor: 'rgba(14, 10, 22, 0.92)',
  },
  attachChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    maxWidth: 220,
  },
  attachChipText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: 12,
    flexShrink: 1,
  },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.xs,
    paddingHorizontal: THEME.spacing.md,
    paddingVertical: THEME.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.holographicBorder,
    backgroundColor: 'rgba(8, 7, 13, 0.95)',
  },
  composerInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 110,
    backgroundColor: THEME.colors.charcoal,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    paddingHorizontal: THEME.spacing.md,
    paddingVertical: 10,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: 14,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
  },
  langSheet: {
    backgroundColor: THEME.colors.charcoal,
    margin: THEME.spacing.lg,
    borderRadius: THEME.radius.xl,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    padding: THEME.spacing.lg,
    gap: THEME.spacing.sm,
  },
  modalTitle: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.displayBold,
    fontSize: 18,
  },
  langOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.surface,
  },
  langOptionActive: {
    borderWidth: 1,
    borderColor: THEME.colors.crimsonGlow,
  },
  langOptionText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 15,
  },
});
