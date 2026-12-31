import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { THEME } from '@/constants/theme';
import { AnswerValue, ExamQuestion } from '@/services/api/tsukuyomiService';

export interface QuestionRendererProps {
  question: ExamQuestion;
  value: AnswerValue | undefined;
  onChange: (val: AnswerValue | undefined) => void;
  disabled?: boolean;
}

function DiagramPreview({ diagramKey }: { diagramKey?: ExamQuestion['imageDiagramKey'] }) {
  if (!diagramKey) return null;

  return (
    <View style={styles.diagramBox}>
      {diagramKey === 'right_triangle' ? (
        <Svg width={220} height={140} viewBox="0 0 220 140">
          <Polygon
            points="40,115 170,115 40,25"
            fill="rgba(129,43,219,0.22)"
            stroke={THEME.colors.crimsonGlow}
            strokeWidth={2.5}
          />
          <Rect x={40} y={103} width={12} height={12} stroke={THEME.colors.textPrimary} fill="none" />
          <SvgText x={24} y={24} fill={THEME.colors.textPrimary} fontSize={12}>A</SvgText>
          <SvgText x={24} y={125} fill={THEME.colors.textPrimary} fontSize={12}>B</SvgText>
          <SvgText x={176} y={125} fill={THEME.colors.textPrimary} fontSize={12}>C</SvgText>
          <SvgText x={14} y={72} fill={THEME.colors.gold} fontSize={11}>3 cm</SvgText>
          <SvgText x={92} y={132} fill={THEME.colors.gold} fontSize={11}>4 cm</SvgText>
        </Svg>
      ) : null}

      {diagramKey === 'ray_optics' ? (
        <Svg width={220} height={130} viewBox="0 0 220 130">
          <Line x1={20} y1={105} x2={200} y2={105} stroke={THEME.colors.textSecondary} strokeWidth={3} />
          <Line x1={110} y1={20} x2={110} y2={105} stroke={THEME.colors.purpleGlow} strokeDasharray="4 4" strokeWidth={1.5} />
          <Line x1={55} y1={30} x2={110} y2={105} stroke={THEME.colors.crimsonGlow} strokeWidth={2.5} />
          <Line x1={110} y1={105} x2={165} y2={30} stroke={THEME.colors.gold} strokeWidth={2.5} />
          <SvgText x={76} y={62} fill={THEME.colors.crimsonGlow} fontSize={11}>35°</SvgText>
          <SvgText x={122} y={62} fill={THEME.colors.gold} fontSize={11}>r = ?</SvgText>
        </Svg>
      ) : null}

      {diagramKey === 'plant_cell' ? (
        <Svg width={220} height={135} viewBox="0 0 220 135">
          <Rect x={25} y={15} width={170} height={105} rx={16} fill="rgba(16,185,129,0.08)" stroke={THEME.colors.textSecondary} strokeWidth={2.5} />
          <Circle cx={75} cy={55} r={18} fill="rgba(129,43,219,0.45)" stroke={THEME.colors.purpleGlow} strokeWidth={2} />
          <Circle cx={145} cy={45} r={12} fill="rgba(16,185,129,0.65)" stroke={THEME.colors.success} strokeWidth={2} />
          <Rect x={115} y={70} width={58} height={32} rx={10} fill="rgba(56,189,248,0.22)" stroke={THEME.colors.cyan} strokeWidth={1.5} />
          <SvgText x={56} y={59} fill={THEME.colors.textPrimary} fontSize={10}>Nucleus</SvgText>
          <SvgText x={120} y={29} fill={THEME.colors.success} fontSize={10}>Chloroplast</SvgText>
          <SvgText x={124} y={90} fill={THEME.colors.cyan} fontSize={10}>Vacuole</SvgText>
        </Svg>
      ) : null}
    </View>
  );
}

export function QuestionRenderer({
  question,
  value,
  onChange,
  disabled = false,
}: QuestionRendererProps) {
  const isSingleChoice =
    question.questionType === 'mcq' ||
    question.questionType === 'true_false' ||
    question.questionType === 'assertion_reason' ||
    question.questionType === 'passage' ||
    question.questionType === 'image_based';

  return (
    <GlassCard style={styles.card}>
      <View style={styles.metaRow}>
        <Text style={styles.typeBadge}>
          {question.questionType.replace('_', ' ').toUpperCase()}
        </Text>
        <Text style={styles.diffText}>
          {question.subject} • {question.difficulty.toUpperCase()}
        </Text>
      </View>

      {question.passage ? (
        <View style={styles.passageBox}>
          <Text style={styles.passageLabel}>PASSAGE</Text>
          <Text style={styles.passageText}>{question.passage}</Text>
        </View>
      ) : null}

      {question.imageDiagramKey ? (
        <View style={styles.imageSection}>
          <DiagramPreview diagramKey={question.imageDiagramKey} />
          {question.imageCaption ? (
            <Text style={styles.captionText}>{question.imageCaption}</Text>
          ) : null}
        </View>
      ) : null}

      <Text style={styles.promptText}>{question.prompt}</Text>

      {isSingleChoice && question.options ? (
        <View style={styles.optionsList}>
          {question.options.map((opt) => {
            const selected = value === opt;
            return (
              <Pressable
                key={opt}
                disabled={disabled}
                onPress={() => onChange(opt)}
                style={[styles.optionBtn, selected && styles.optionBtnSelected]}
              >
                <Ionicons
                  name={selected ? 'radio-button-on' : 'radio-button-off'}
                  size={18}
                  color={selected ? THEME.colors.crimsonGlow : THEME.colors.textMuted}
                />
                <Text style={styles.optionText}>{opt}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {question.questionType === 'multiple_select' && question.options ? (
        <View style={styles.optionsList}>
          <Text style={styles.helperText}>Select all correct options:</Text>
          {question.options.map((opt) => {
            const currentArr = Array.isArray(value) ? value : [];
            const checked = currentArr.includes(opt);
            return (
              <Pressable
                key={opt}
                disabled={disabled}
                onPress={() => {
                  const next = checked
                    ? currentArr.filter((item) => item !== opt)
                    : [...currentArr, opt];
                  onChange(next);
                }}
                style={[styles.optionBtn, checked && styles.optionBtnSelected]}
              >
                <Ionicons
                  name={checked ? 'checkbox' : 'square-outline'}
                  size={18}
                  color={checked ? THEME.colors.purpleGlow : THEME.colors.textMuted}
                />
                <Text style={styles.optionText}>{opt}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {(question.questionType === 'fill_blank' || question.questionType === 'numerical') ? (
        <TextInput
          editable={!disabled}
          value={value !== undefined && value !== null ? String(value) : ''}
          onChangeText={(txt) => onChange(txt)}
          keyboardType={question.questionType === 'numerical' ? 'numeric' : 'default'}
          placeholder={
            question.questionType === 'numerical'
              ? 'Enter numeric answer...'
              : 'Type your answer...'
          }
          placeholderTextColor={THEME.colors.textMuted}
          style={styles.textInput}
        />
      ) : null}

      {question.questionType === 'match' && question.matchPairs ? (
        <View style={styles.matchWrap}>
          <Text style={styles.helperText}>Tap each row to cycle its matching definition:</Text>
          {question.matchPairs.map((pair) => {
            const currentMap =
              typeof value === 'object' && value !== null && !Array.isArray(value)
                ? value
                : {};
            const assignedRight = currentMap[pair.left] || '';
            const rightPool = question.matchPairs?.map((p) => p.right) ?? [];
            return (
              <Pressable
                key={pair.left}
                disabled={disabled}
                onPress={() => {
                  const curIdx = rightPool.indexOf(assignedRight);
                  const nextRight = rightPool[(curIdx + 1) % Math.max(1, rightPool.length)];
                  onChange({ ...currentMap, [pair.left]: nextRight });
                }}
                style={styles.matchRow}
              >
                <Text style={styles.matchLeft}>{pair.left}</Text>
                <Ionicons name="arrow-forward" size={14} color={THEME.colors.purpleGlow} />
                <Text style={styles.matchRight}>
                  {assignedRight || 'Tap to select match'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <Text style={styles.sourceText}>Source: {question.source}</Text>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: 12 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  typeBadge: {
    color: THEME.colors.crimsonGlow,
    fontFamily: THEME.fonts.nav,
    fontSize: 11,
    letterSpacing: 0.8,
  },
  diffText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.nav, fontSize: 11 },
  passageBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    gap: 4,
  },
  passageLabel: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.nav, fontSize: 10 },
  passageText: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs, lineHeight: 18 },
  imageSection: { alignItems: 'center', gap: 6 },
  diagramBox: {
    padding: 10,
    borderRadius: 12,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
  },
  captionText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 11, textAlign: 'center' },
  promptText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.bodySemiBold,
    fontSize: THEME.fontSizes.md,
    lineHeight: 22,
  },
  helperText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  optionsList: { gap: 8 },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  optionBtnSelected: {
    backgroundColor: THEME.colors.crimsonMuted,
    borderColor: THEME.colors.crimsonGlow,
  },
  optionText: { flex: 1, color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.sm },
  textInput: {
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.bodyMedium,
    fontSize: THEME.fontSizes.md,
  },
  matchWrap: { gap: 8 },
  matchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  matchLeft: { flex: 0.9, color: THEME.colors.textPrimary, fontFamily: THEME.fonts.bodySemiBold, fontSize: THEME.fontSizes.xs },
  matchRight: { flex: 1.4, color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  sourceText: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10 },
});
