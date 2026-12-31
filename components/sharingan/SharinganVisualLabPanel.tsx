import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { PrimaryButton, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import { gameForgePersistence } from '@/services/firebase/gameForgePersistence';
import {
  classifyVisualExplanation,
  strokeToPolylinePoints,
  type WhiteboardStroke,
} from '@/services/sharingan/visualTutorEngine';

const BRUSH_COLORS = ['#FF174F', '#A45CFF', '#38BDF8', '#FBBF24', '#10B981'];

export function SharinganVisualLabPanel() {
  const [prompt, setPrompt] = useState('Explain projectile motion with gravity');
  const [submittedPrompt, setSubmittedPrompt] = useState('Explain projectile motion with gravity');
  const [brushColor, setBrushColor] = useState(BRUSH_COLORS[0]);
  const [strokes, setStrokes] = useState<WhiteboardStroke[]>([]);
  const [zoom, setZoom] = useState<1 | 1.25>(1);
  const [boardNotice, setBoardNotice] = useState<string | null>(null);
  const strokeCounterRef = useRef(0);

  const handleSaveBoard = async () => {
    setBoardNotice(null);
    const ok = await gameForgePersistence.saveWhiteboardLesson(submittedPrompt, strokes);
    setBoardNotice(
      ok
        ? 'Whiteboard saved to your Firebase account.'
        : 'Sign in with Firebase connected to persist whiteboard strokes.'
    );
  };

  const handleLoadBoard = async () => {
    setBoardNotice(null);
    const doc = await gameForgePersistence.loadWhiteboardLesson();
    if (doc && Array.isArray(doc.strokes)) {
      setStrokes(doc.strokes);
      if (doc.title) setSubmittedPrompt(doc.title);
      setBoardNotice(`Restored ${doc.strokes.length} stroke(s) from Firebase.`);
    } else {
      setBoardNotice('No saved whiteboard lesson found yet.');
    }
  };

  const plan = useMemo(
    () => classifyVisualExplanation(submittedPrompt),
    [submittedPrompt]
  );

  const handleGrant = (locX: number, locY: number) => {
    const id = `wb-${strokeCounterRef.current++}`;
    setStrokes((prev) => [...prev, { id, color: brushColor, points: [{ x: locX, y: locY }] }]);
  };

  const handleMove = (locX: number, locY: number) => {
    setStrokes((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      // Cap points per stroke and skip micro-jitter (<2px) for smooth low-end Android dragging
      if (last.points.length >= 250) return prev;
      const tail = last.points[last.points.length - 1];
      if (tail && Math.hypot(locX - tail.x, locY - tail.y) < 2) return prev;
      const copy = [...prev];
      copy[copy.length - 1] = { ...last, points: [...last.points, { x: locX, y: locY }] };
      return copy;
    });
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Prominent Document Learning Entry */}
      <GlassCard style={styles.docBanner}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={styles.eyebrow}>DOCUMENT LEARNING CHAMBER</Text>
          <Text style={styles.bannerTitle}>Upload PDF, DOCX, PPTX or Notes</Text>
          <Text style={styles.sub}>
            Extract chapters, generate visual activities, and launch interactive learning games.
          </Text>
        </View>
        <PrimaryButton
          title="Open Game Forge"
          onPress={() => router.push('/modules/game-forge')}
          icon={<Ionicons name="cloud-upload-outline" size={15} color="#fff" />}
        />
      </GlassCard>

      {/* Live Visual AI Tutor Planner */}
      <GlassCard style={styles.card}>
        <Text style={styles.eyebrow}>LIVE VISUAL AI TUTOR</Text>
        <View style={styles.row}>
          <TextInput
            value={prompt}
            onChangeText={setPrompt}
            placeholder="Ask any Physics, Bio, Math, Chem, History or Coding concept..."
            placeholderTextColor={THEME.colors.textMuted}
            style={[styles.input, { flex: 1 }]}
          />
          <SecondaryButton
            title="Plan Visual"
            onPress={() => setSubmittedPrompt(prompt)}
          />
        </View>
        <View style={styles.planBox}>
          <Text style={styles.planTitle}>
            {plan.subject.toUpperCase()} • {plan.format.toUpperCase()}
          </Text>
          <Text style={styles.body}>{plan.whyChosen}</Text>
          {plan.steps.map((st, idx) => (
            <Text key={st.label} style={styles.stepText}>
              {idx + 1}. {st.label}: {st.detail}
            </Text>
          ))}
        </View>
      </GlassCard>

      {/* Interactive Freehand Educational Whiteboard */}
      <GlassCard style={styles.card}>
        <View style={styles.headerRow}>
          <Text style={styles.eyebrow}>INTERACTIVE AI WHITEBOARD ({strokes.length} strokes)</Text>
          <View style={styles.row}>
            <Pressable
              onPress={() => setZoom((z) => (z === 1 ? 1.25 : 1))}
              style={styles.miniBtn}
            >
              <Text style={styles.miniText}>{zoom}×</Text>
            </Pressable>
            <Pressable
              onPress={() => setStrokes((prev) => prev.slice(0, -1))}
              style={styles.miniBtn}
            >
              <Text style={styles.miniText}>Undo</Text>
            </Pressable>
            <Pressable onPress={() => void handleSaveBoard()} style={styles.miniBtn}>
              <Text style={[styles.miniText, { color: THEME.colors.success }]}>Save</Text>
            </Pressable>
            <Pressable onPress={() => void handleLoadBoard()} style={styles.miniBtn}>
              <Text style={[styles.miniText, { color: THEME.colors.cyan }]}>Load</Text>
            </Pressable>
            <Pressable onPress={() => setStrokes([])} style={styles.miniBtn}>
              <Text style={[styles.miniText, { color: THEME.colors.error }]}>Clear</Text>
            </Pressable>
          </View>
        </View>
        {boardNotice ? <Text style={styles.sub}>{boardNotice}</Text> : null}

        <View style={styles.colorRow}>
          {BRUSH_COLORS.map((c) => (
            <Pressable
              key={c}
              onPress={() => setBrushColor(c)}
              style={[
                styles.swatch,
                { backgroundColor: c },
                brushColor === c && styles.swatchActive,
              ]}
              accessibilityLabel={`Brush color ${c}`}
            />
          ))}
        </View>

        <View
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderGrant={(e) => handleGrant(e.nativeEvent.locationX, e.nativeEvent.locationY)}
          onResponderMove={(e) => handleMove(e.nativeEvent.locationX, e.nativeEvent.locationY)}
          style={styles.board}
        >
          <View style={[StyleSheet.absoluteFill, { transform: [{ scale: zoom }] }]}>
            <Svg width="100%" height="100%">
              {strokes.map((s) => (
                <Polyline
                  key={s.id}
                  points={strokeToPolylinePoints(s)}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={2.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
            </Svg>
          </View>
          {strokes.length === 0 ? (
            <Text pointerEvents="none" style={styles.boardHint}>
              Draw diagrams, vectors, or annotations directly here…
            </Text>
          ) : null}
        </View>
      </GlassCard>

      {/* Connected OBITO Ecosystem */}
      <GlassCard style={styles.card}>
        <Text style={styles.eyebrow}>CONNECTED OBITO AI ECOSYSTEM</Text>
        <View style={styles.wrapRow}>
          {[
            { label: 'My Learning', route: '/modules/curriculum' },
            { label: 'Kamui Library', route: '/modules/kamui-library' },
            { label: 'Scrolls', route: '/modules/scrolls' },
            { label: 'Training Ground', route: '/modules/training-ground' },
            { label: 'Game Forge', route: '/modules/game-forge' },
            { label: 'Rinnegan Analytics', route: '/modules/rinnegan' },
            { label: 'Shinobi Missions', route: '/modules/shinobi-missions' },
          ].map((item) => (
            <Pressable
              key={item.route}
              onPress={() => router.push(item.route as never)}
              style={styles.linkChip}
            >
              <Text style={styles.miniText}>{item.label} →</Text>
            </Pressable>
          ))}
        </View>
      </GlassCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 12, gap: 12 },
  docBanner: { padding: 14, gap: 10, borderColor: THEME.colors.crimsonGlow },
  card: { padding: 14, gap: 10 },
  eyebrow: { color: THEME.colors.crimsonGlow, fontFamily: THEME.fonts.nav, fontSize: 10, letterSpacing: 1 },
  bannerTitle: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: 15 },
  sub: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: 11 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  row: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  input: {
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: 12,
  },
  planBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    gap: 4,
  },
  planTitle: { color: THEME.colors.goldGlow, fontFamily: THEME.fonts.nav, fontSize: 11 },
  body: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: 11 },
  stepText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.body, fontSize: 11 },
  miniBtn: {
    minHeight: 40,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  miniText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
  colorRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  swatch: { width: 32, height: 32, borderRadius: 16 },
  swatchActive: { borderWidth: 2.5, borderColor: '#ffffff' },
  board: {
    height: 190,
    borderRadius: 12,
    backgroundColor: '#09070E',
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  boardHint: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 11 },
  linkChip: {
    minHeight: 40,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    justifyContent: 'center',
  },
});
