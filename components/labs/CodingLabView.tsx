import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { GlassCard } from '@/components/cards';
import { ErrorMessage, PrimaryButton, SecondaryButton } from '@/components/common';
import { CodingStationsPanel } from '@/components/labs/CodingStationsPanel';
import { THEME } from '@/constants/theme';
import {
  buildSandboxedPreviewHtml,
  formatCodeText,
  getLineNumbers,
  sanitizeNewFileName,
} from '@/services/coding/codingLabUtils';
import {
  CodeExecutionResult,
  SupportedLanguage,
  trainingGroundService,
} from '@/services/api/trainingGroundService';

export interface CodingLabViewProps {
  supportedRuntimes: Record<SupportedLanguage, boolean>;
  onSaveReport: (
    experimentId: string,
    title: string,
    stateJson: Record<string, unknown>,
    resultsJson: Record<string, unknown>,
    reportText: string
  ) => void;
  onUpdateAiContext: (name: string, summary: string) => void;
}

interface CodeFile {
  name: string;
  language: SupportedLanguage;
  content: string;
}

const SAMPLE_FILES: Record<SupportedLanguage, CodeFile> = {
  python: {
    name: 'main.py',
    language: 'python',
    content: '# Beginner Challenge: Print first 5 squares\nfor i in range(1, 6):\n    print(f"Shinobi Step {i}: {i * i}")\n',
  },
  javascript: {
    name: 'app.js',
    language: 'javascript',
    content: '// Sum of array elements\nconst scores = [18, 20, 19, 22];\nconst total = scores.reduce((a, b) => a + b, 0);\nconsole.log("Total Score:", total);\n',
  },
  html: {
    name: 'index.html',
    language: 'html',
    content: '<div style="background:#120F1B;color:#F5F1FA;padding:16px;font-family:sans-serif;">\n  <h2 style="color:#FF174F;">OBITO AI Lab</h2>\n  <p>Live HTML Preview Ready!</p>\n</div>',
  },
  css: {
    name: 'styles.css',
    language: 'css',
    content: '.preview-card {\n  background: #181424;\n  color: #F5F1FA;\n  padding: 16px;\n  border: 2px solid #812BDB;\n  border-radius: 12px;\n}',
  },
  c: {
    name: 'main.c',
    language: 'c',
    content: '#include <stdio.h>\nint main() {\n  printf("Hello Shinobi!\\n");\n  return 0;\n}\n',
  },
  cpp: {
    name: 'main.cpp',
    language: 'cpp',
    content: '#include <iostream>\nint main() {\n  std::cout << "Hello Shinobi!" << std::endl;\n  return 0;\n}\n',
  },
};

const LANGUAGES: { id: SupportedLanguage; label: string }[] = [
  { id: 'python', label: 'Python' },
  { id: 'javascript', label: 'JavaScript' },
  { id: 'html', label: 'HTML' },
  { id: 'css', label: 'CSS' },
  { id: 'c', label: 'C' },
  { id: 'cpp', label: 'C++' },
];

export function CodingLabView({
  supportedRuntimes,
  onSaveReport,
  onUpdateAiContext,
}: CodingLabViewProps) {
  const [files, setFiles] = useState<CodeFile[]>([
    SAMPLE_FILES.python,
    SAMPLE_FILES.javascript,
    SAMPLE_FILES.html,
  ]);
  const [activeFileIdx, setActiveFileIdx] = useState(0);
  const [newFileName, setNewFileName] = useState('');
  const [showLocalPreview, setShowLocalPreview] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<CodeExecutionResult | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const activeFile = files[activeFileIdx] ?? files[0];
  const lineNums = getLineNumbers(activeFile.content);

  const updateActiveContent = (content: string) => {
    setFiles((prev) => prev.map((f, idx) => (idx === activeFileIdx ? { ...f, content } : f)));
  };

  const handleCreateFile = () => {
    const checked = sanitizeNewFileName(newFileName);
    if (!checked.valid) {
      setErrorText(checked.error);
      return;
    }
    setErrorText(null);
    const ext = checked.name.split('.').pop()?.toLowerCase();
    const lang: SupportedLanguage =
      ext === 'py'
        ? 'python'
        : ext === 'html'
          ? 'html'
          : ext === 'css'
            ? 'css'
            : ext === 'c'
              ? 'c'
              : ext === 'cpp'
                ? 'cpp'
                : 'javascript';
    setFiles((prev) => [...prev, { name: checked.name, language: lang, content: SAMPLE_FILES[lang].content }]);
    setActiveFileIdx(files.length);
    setNewFileName('');
  };

  const handleDeleteActiveFile = () => {
    if (files.length <= 1) {
      setErrorText('Keep at least one file in the workspace.');
      return;
    }
    setErrorText(null);
    setFiles((prev) => prev.filter((_, idx) => idx !== activeFileIdx));
    setActiveFileIdx((idx) => Math.max(0, idx - 1));
  };

  const handleSelectLanguage = (lang: SupportedLanguage) => {
    const existingIdx = files.findIndex((f) => f.language === lang);
    if (existingIdx !== -1) {
      setActiveFileIdx(existingIdx);
    } else {
      setFiles((prev) => [...prev, SAMPLE_FILES[lang]]);
      setActiveFileIdx(files.length);
    }
    setResult(null);
    setErrorText(null);
  };

  const handleFormat = () => {
    const { formatted } = formatCodeText(activeFile.content);
    updateActiveContent(formatted);
  };

  const handleRun = async () => {
    setRunning(true);
    setErrorText(null);
    try {
      const res = await trainingGroundService.runCode(activeFile.language, activeFile.content);
      setResult(res);
      onUpdateAiContext(
        `Coding Lab (${activeFile.name})`,
        `Language=${activeFile.language}\nCode:\n${activeFile.content.slice(0, 500)}\nStdout: ${res.stdout}\nStderr: ${res.stderr}`
      );
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Code execution failed.');
    } finally {
      setRunning(false);
    }
  };

  const runtimeSupported = supportedRuntimes[activeFile.language] ?? false;

  return (
    <View style={styles.container}>
      <CodingStationsPanel
        supportedRuntimes={supportedRuntimes}
        onSaveReport={onSaveReport}
        onUpdateAiContext={onUpdateAiContext}
      />
      {/* Language Selector */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        {LANGUAGES.map((lang) => {
          const active = activeFile.language === lang.id;
          const ok = supportedRuntimes[lang.id];
          return (
            <Pressable
              key={lang.id}
              onPress={() => handleSelectLanguage(lang.id)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={styles.chipText}>
                {lang.label} {ok ? '' : '(No Compiler)'}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Multi-File Explorer */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        {files.map((file, idx) => (
          <Pressable
            key={`${file.name}-${idx}`}
            onPress={() => setActiveFileIdx(idx)}
            style={[styles.fileTab, idx === activeFileIdx && styles.fileTabActive]}
          >
            <Ionicons name="code-slash-outline" size={13} color={THEME.colors.purpleGlow} />
            <Text style={styles.fileName}>{file.name}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <GlassCard style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.eyebrow}>
            {activeFile.name} • {runtimeSupported ? 'ISOLATED SANDBOX READY' : 'UNSUPPORTED RUNTIME'}
          </Text>
          <View style={styles.btnRow}>
            <Pressable onPress={handleFormat} style={styles.miniBtn}>
              <Text style={styles.miniText}>Format</Text>
            </Pressable>
            <Pressable onPress={handleDeleteActiveFile} style={styles.miniBtn}>
              <Text style={[styles.miniText, { color: THEME.colors.error }]}>Delete</Text>
            </Pressable>
          </View>
        </View>

        {/* New File Creator */}
        <View style={styles.newFileRow}>
          <TextInput
            value={newFileName}
            onChangeText={setNewFileName}
            placeholder="New file (e.g., app.js, style.css)"
            placeholderTextColor={THEME.colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.newFileInput}
          />
          <Pressable onPress={handleCreateFile} style={styles.miniBtn}>
            <Text style={styles.miniText}>+ Create</Text>
          </Pressable>
        </View>

        {/* Editor with Line Numbers */}
        <View style={styles.editorShell}>
          <View style={styles.gutter}>
            {lineNums.map((n) => (
              <Text key={n} style={styles.lineNum}>{n}</Text>
            ))}
          </View>
          <TextInput
            value={activeFile.content}
            onChangeText={updateActiveContent}
            multiline
            autoCapitalize="none"
            autoCorrect={false}
            textAlignVertical="top"
            style={[styles.codeEditor, { flex: 1, borderWidth: 0, borderRadius: 0 }]}
          />
        </View>

        {errorText ? <ErrorMessage message={errorText} /> : null}

        <View style={styles.btnRow}>
          <PrimaryButton
            title={running ? 'Running...' : 'Run Code'}
            onPress={() => void handleRun()}
            style={{ flex: 1 }}
          />
          <SecondaryButton
            title={showLocalPreview ? 'Hide Preview' : 'Preview HTML'}
            onPress={() => setShowLocalPreview((v) => !v)}
          />
          <SecondaryButton
            title="Reset"
            onPress={() => updateActiveContent(SAMPLE_FILES[activeFile.language].content)}
          />
        </View>
        <View style={styles.btnRow}>
          <SecondaryButton
            title="AI Explain Code"
            onPress={() =>
              onUpdateAiContext(
                `Explain: ${activeFile.name}`,
                `Explain this ${activeFile.language} code clearly:\n${activeFile.content.slice(0, 600)}`
              )
            }
            style={{ flex: 1 }}
          />
          <SecondaryButton
            title="AI Find Bugs"
            onPress={() =>
              onUpdateAiContext(
                `Debug: ${activeFile.name}`,
                `Check this ${activeFile.language} code for bugs or edge cases:\n${activeFile.content.slice(0, 600)}`
              )
            }
            style={{ flex: 1 }}
          />
        </View>
      </GlassCard>

      {showLocalPreview && Platform.OS === 'web' && (activeFile.language === 'html' || activeFile.language === 'css') ? (
        <GlassCard style={styles.card}>
          <Text style={styles.eyebrow}>SANDBOXED LOCAL HTML/CSS PREVIEW</Text>
          <iframe
            title="Coding Lab Local Preview"
            sandbox="allow-scripts"
            srcDoc={buildSandboxedPreviewHtml(
              activeFile.language === 'html'
                ? activeFile.content
                : '<div class="preview-card">Styled CSS Preview Card</div>',
              activeFile.language === 'css' ? activeFile.content : ''
            )}
            style={{ width: '100%', height: 150, border: 'none', borderRadius: 8 }}
          />
        </GlassCard>
      ) : null}

      {/* Output Console & Live Preview */}
      {result ? (
        <GlassCard style={styles.card}>
          <Text style={styles.eyebrow}>
            CONSOLE OUTPUT ({result.executionMs} ms) {result.supported ? '' : '• UNSUPPORTED'}
          </Text>
          {result.stdout ? <Text selectable style={styles.stdout}>{result.stdout}</Text> : null}
          {result.stderr ? <Text selectable style={styles.stderr}>{result.stderr}</Text> : null}

          {result.previewHtml && Platform.OS === 'web' ? (
            <View style={styles.previewWrap}>
              <Text style={styles.miniText}>Live HTML/CSS Preview:</Text>
              <iframe
                title="Coding Lab Preview"
                sandbox="allow-scripts"
                srcDoc={result.previewHtml}
                style={{ width: '100%', height: 150, border: 'none', borderRadius: 8 }}
              />
            </View>
          ) : null}

          <SecondaryButton
            title="Save Code Project to My Lab Projects"
            onPress={() =>
              onSaveReport(
                `coding-${activeFile.language}`,
                `Code: ${activeFile.name}`,
                { files, activeFile },
                result as unknown as Record<string, unknown>,
                `Executed ${activeFile.name} (${result.executionMs}ms): ${result.stdout || result.stderr}`
              )
            }
          />
        </GlassCard>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  strip: { maxHeight: 40 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 8,
  },
  chipActive: { backgroundColor: THEME.colors.crimsonMuted, borderColor: THEME.colors.crimsonGlow },
  chipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  fileTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 6,
  },
  fileTabActive: { borderColor: THEME.colors.purpleGlow, backgroundColor: THEME.colors.purpleMuted },
  fileName: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.bodyMedium, fontSize: 11 },
  card: { padding: 14, gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 11, letterSpacing: 0.8 },
  miniBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  miniText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  newFileRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  newFileInput: {
    flex: 1,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: 11,
  },
  editorShell: {
    flexDirection: 'row',
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    borderRadius: 12,
    overflow: 'hidden',
  },
  gutter: {
    paddingVertical: 12,
    paddingHorizontal: 8,
    backgroundColor: '#0A0810',
    borderRightWidth: 1,
    borderRightColor: THEME.colors.border,
    alignItems: 'flex-end',
  },
  lineNum: {
    color: THEME.colors.textMuted,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    fontSize: 11,
    lineHeight: 18,
  },
  codeEditor: {
    minHeight: 165,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    borderRadius: 12,
    padding: 12,
    color: '#A7F3D0',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    fontSize: 12,
    lineHeight: 18,
  },
  btnRow: { flexDirection: 'row', gap: 8 },
  stdout: {
    color: THEME.colors.success,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    fontSize: 12,
    backgroundColor: THEME.colors.deepBlack,
    padding: 10,
    borderRadius: 8,
  },
  stderr: {
    color: THEME.colors.error,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    fontSize: 12,
    backgroundColor: THEME.colors.errorMuted,
    padding: 10,
    borderRadius: 8,
  },
  previewWrap: { gap: 6 },
});
