import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { FONT_FAMILIES, KAMUI_NIGHTFALL } from '@/constants/theme';
import { useActiveAccentPreset } from '@/stores/useVisualPreferencesStore';

type MathStation = 'graphing' | 'geometry' | 'mensuration' | 'trigonometry';
type SolidType = 'cube' | 'cylinder' | 'sphere' | 'cone';

const MATH_TOOLS = [
  { name: 'Cartesian Plotter', status: 'INTERACTIVE' },
  { name: 'Unit Circle Explorer', status: 'INTERACTIVE' },
  { name: 'Right-Triangle Solver', status: 'INTERACTIVE' },
  { name: '3D Mensuration Bench', status: 'INTERACTIVE' },
  { name: 'Digital Ruler', status: 'CATALOGUE_ONLY' },
  { name: 'Protractor (360°)', status: 'CATALOGUE_ONLY' },
  { name: 'Compass Tool', status: 'CATALOGUE_ONLY' },
  { name: 'Set Squares', status: 'CATALOGUE_ONLY' },
  { name: 'Matrix Visualiser', status: 'CATALOGUE_ONLY' },
  { name: 'Vector Plotter', status: 'CATALOGUE_ONLY' },
  { name: 'Polyhedron Net', status: 'CATALOGUE_ONLY' },
  { name: 'Histogram Builder', status: 'CATALOGUE_ONLY' },
] as const;

export function MathematicsLabView() {
  const accent = useActiveAccentPreset();
  const [station, setStation] = useState<MathStation>('graphing');

  // Graphing (y = a*x^2 + b*x + c)
  const [a, setA] = useState(1);
  const [b, setB] = useState(0);
  const [c, setC] = useState(-1);

  // Geometry (right triangle legs)
  const [legA, setLegA] = useState(3);
  const [legB, setLegB] = useState(4);

  // Mensuration
  const [solid, setSolid] = useState<SolidType>('cylinder');
  const [radius, setRadius] = useState(3);
  const [height, setHeight] = useState(5);

  // Trigonometry
  const [angleDeg, setAngleDeg] = useState(45);

  // Deterministic math computations
  const disc = b * b - 4 * a * c;
  const vertexX = a !== 0 ? -b / (2 * a) : 0;
  const vertexY = a * vertexX * vertexX + b * vertexX + c;

  const hyp = Math.sqrt(legA * legA + legB * legB);
  const triArea = 0.5 * legA * legB;
  const triPerim = legA + legB + hyp;
  const angleA = (Math.atan2(legA, legB) * 180) / Math.PI;

  const rad = (angleDeg * Math.PI) / 180;
  const sinVal = Math.sin(rad);
  const cosVal = Math.cos(rad);
  const tanVal = Math.abs(cosVal) < 1e-6 ? 'Undefined' : Math.tan(rad).toFixed(3);

  const solidStats = (() => {
    if (solid === 'cube') {
      return {
        label: `Cube (side = ${radius})`,
        volume: radius * radius * radius,
        surfaceArea: 6 * radius * radius,
        formula: 'V = s³  |  SA = 6s²',
      };
    }
    if (solid === 'sphere') {
      return {
        label: `Sphere (r = ${radius})`,
        volume: (4 / 3) * Math.PI * radius ** 3,
        surfaceArea: 4 * Math.PI * radius ** 2,
        formula: 'V = ⁴⁄₃πr³  |  SA = 4πr²',
      };
    }
    if (solid === 'cone') {
      const slant = Math.sqrt(radius ** 2 + height ** 2);
      return {
        label: `Cone (r = ${radius}, h = ${height})`,
        volume: (1 / 3) * Math.PI * radius ** 2 * height,
        surfaceArea: Math.PI * radius * (radius + slant),
        formula: 'V = ⅓πr²h  |  SA = πr(r + l)',
      };
    }
    return {
      label: `Cylinder (r = ${radius}, h = ${height})`,
      volume: Math.PI * radius ** 2 * height,
      surfaceArea: 2 * Math.PI * radius * (radius + height),
      formula: 'V = πr²h  |  SA = 2πr(r + h)',
    };
  })();

  const parabolaPts = (() => {
    const pts: string[] = [];
    for (let x = -5; x <= 5; x += 0.25) {
      const y = a * x * x + b * x + c;
      const sx = 170 + x * 24;
      const sy = 105 - y * 14;
      if (sy >= 8 && sy <= 202) {
        pts.push(`${sx.toFixed(1)},${sy.toFixed(1)}`);
      }
    }
    return pts.join(' ');
  })();

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <GlassCard style={styles.heroCard}>
        <View style={styles.heroRow}>
          <Ionicons name="analytics-outline" size={22} color="#FBBF24" />
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>MATHEMATICS LABORATORY</Text>
            <Text style={styles.heroSub}>
              Deterministic graphing, right-triangle geometry, 3D mensuration & unit-circle trigonometry.
            </Text>
          </View>
        </View>
      </GlassCard>

      {/* Station tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRow}>
        {(
          [
            { id: 'graphing', label: 'Function Grapher' },
            { id: 'geometry', label: 'Right Triangle' },
            { id: 'mensuration', label: '3D Mensuration' },
            { id: 'trigonometry', label: 'Unit Circle' },
          ] as { id: MathStation; label: string }[]
        ).map((tab) => {
          const active = station === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => setStation(tab.id)}
              style={[
                styles.tabPill,
                active && { backgroundColor: accent.muted, borderColor: accent.primary },
              ]}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {station === 'graphing' ? (
        <GlassCard style={styles.panel}>
          <Text style={styles.panelTitle}>Quadratic & Linear Grapher: y = {a}x² + ({b})x + ({c})</Text>
          <View style={styles.canvas}>
            <Svg width="100%" height={210} viewBox="0 0 340 210">
              <Line x1="16" y1="105" x2="324" y2="105" stroke="rgba(248,248,252,0.35)" strokeWidth="1.2" />
              <Line x1="170" y1="10" x2="170" y2="200" stroke="rgba(248,248,252,0.35)" strokeWidth="1.2" />
              {parabolaPts ? (
                <Polyline points={parabolaPts} fill="none" stroke="#FBBF24" strokeWidth="2.6" />
              ) : null}
              {a !== 0 ? (
                <Circle
                  cx={170 + vertexX * 24}
                  cy={Math.max(12, Math.min(198, 105 - vertexY * 14))}
                  r="4.5"
                  fill={accent.primary}
                />
              ) : null}
              <SvgText x="20" y="24" fill="#F8F8FC" fontSize="11.5" fontWeight="bold">
                Δ = {disc.toFixed(2)}  |  Vertex ({vertexX.toFixed(2)}, {vertexY.toFixed(2)})
              </SvgText>
            </Svg>
          </View>
          <View style={styles.controlsGrid}>
            <Stepper label={`a = ${a}`} onDec={() => setA((v) => +(v - 0.5).toFixed(1))} onInc={() => setA((v) => +(v + 0.5).toFixed(1))} />
            <Stepper label={`b = ${b}`} onDec={() => setB((v) => +(v - 1).toFixed(1))} onInc={() => setB((v) => +(v + 1).toFixed(1))} />
            <Stepper label={`c = ${c}`} onDec={() => setC((v) => +(v - 1).toFixed(1))} onInc={() => setC((v) => +(v + 1).toFixed(1))} />
          </View>
          <Text style={styles.readout}>
            {a === 0
              ? `Linear line with slope ${b} and y-intercept ${c}`
              : disc > 0
                ? `Two real roots: x₁ = ${((-b + Math.sqrt(disc)) / (2 * a)).toFixed(2)}, x₂ = ${((-b - Math.sqrt(disc)) / (2 * a)).toFixed(2)}`
                : disc === 0
                  ? `One repeated real root: x = ${vertexX.toFixed(2)}`
                  : 'No real x-intercepts (Δ < 0)'}
          </Text>
        </GlassCard>
      ) : null}

      {station === 'geometry' ? (
        <GlassCard style={styles.panel}>
          <Text style={styles.panelTitle}>Pythagorean Right-Triangle Solver</Text>
          <View style={styles.canvas}>
            <Svg width="100%" height={200} viewBox="0 0 340 200">
              <Polyline points="90,155 240,155 90,45 90,155" fill="rgba(139,92,246,0.22)" stroke="#A855F7" strokeWidth="2.4" />
              <Rect x="90" y="143" width="12" height="12" fill="none" stroke="#FBBF24" strokeWidth="1.5" />
              <SvgText x="52" y="102" fill="#F8F8FC" fontSize="12" fontWeight="bold">a={legA}</SvgText>
              <SvgText x="155" y="174" fill="#F8F8FC" fontSize="12" fontWeight="bold">b={legB}</SvgText>
              <SvgText x="172" y="92" fill="#FBBF24" fontSize="12" fontWeight="bold">c={hyp.toFixed(2)}</SvgText>
            </Svg>
          </View>
          <View style={styles.controlsGrid}>
            <Stepper label={`Leg a = ${legA}`} onDec={() => setLegA((v) => Math.max(1, v - 1))} onInc={() => setLegA((v) => Math.min(20, v + 1))} />
            <Stepper label={`Leg b = ${legB}`} onDec={() => setLegB((v) => Math.max(1, v - 1))} onInc={() => setLegB((v) => Math.min(20, v + 1))} />
          </View>
          <Text style={styles.readout}>
            Hypotenuse c = {hyp.toFixed(3)}  •  Area = {triArea.toFixed(2)}  •  Perimeter = {triPerim.toFixed(2)}  •  ∠A = {angleA.toFixed(1)}°
          </Text>
        </GlassCard>
      ) : null}

      {station === 'mensuration' ? (
        <GlassCard style={styles.panel}>
          <Text style={styles.panelTitle}>{solidStats.label}</Text>
          <View style={styles.solidRow}>
            {(['cube', 'cylinder', 'sphere', 'cone'] as SolidType[]).map((s) => (
              <Pressable
                key={s}
                onPress={() => setSolid(s)}
                style={[styles.tabPill, solid === s && { backgroundColor: accent.muted, borderColor: accent.primary }]}
              >
                <Text style={[styles.tabText, solid === s && styles.tabTextActive]}>{s.toUpperCase()}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.controlsGrid}>
            <Stepper label={solid === 'cube' ? `Side s = ${radius}` : `Radius r = ${radius}`} onDec={() => setRadius((v) => Math.max(1, v - 1))} onInc={() => setRadius((v) => Math.min(20, v + 1))} />
            {solid === 'cylinder' || solid === 'cone' ? (
              <Stepper label={`Height h = ${height}`} onDec={() => setHeight((v) => Math.max(1, v - 1))} onInc={() => setHeight((v) => Math.min(25, v + 1))} />
            ) : null}
          </View>
          <View style={styles.metricBox}>
            <Text style={styles.metricFormula}>{solidStats.formula}</Text>
            <Text style={styles.metricVal}>Volume = {solidStats.volume.toFixed(2)} units³</Text>
            <Text style={styles.metricVal}>Surface Area = {solidStats.surfaceArea.toFixed(2)} units²</Text>
          </View>
        </GlassCard>
      ) : null}

      {station === 'trigonometry' ? (
        <GlassCard style={styles.panel}>
          <Text style={styles.panelTitle}>Unit Circle Explorer (θ = {angleDeg}°)</Text>
          <View style={styles.canvas}>
            <Svg width="100%" height={200} viewBox="0 0 340 200">
              <Line x1="70" y1="100" x2="270" y2="100" stroke="rgba(248,248,252,0.35)" strokeWidth="1.2" />
              <Line x1="170" y1="14" x2="170" y2="186" stroke="rgba(248,248,252,0.35)" strokeWidth="1.2" />
              <Circle cx="170" cy="100" r="72" fill="none" stroke="rgba(168,85,247,0.65)" strokeWidth="1.8" />
              <Line
                x1="170"
                y1="100"
                x2={170 + cosVal * 72}
                y2={100 - sinVal * 72}
                stroke="#FBBF24"
                strokeWidth="2.5"
              />
              <Circle cx={170 + cosVal * 72} cy={100 - sinVal * 72} r="5.5" fill={accent.primary} />
            </Svg>
          </View>
          <Stepper label={`Angle θ = ${angleDeg}°`} onDec={() => setAngleDeg((v) => (v - 15 + 360) % 360)} onInc={() => setAngleDeg((v) => (v + 15) % 360)} />
          <Text style={styles.readout}>
            sin(θ) = {sinVal.toFixed(3)}  •  cos(θ) = {cosVal.toFixed(3)}  •  tan(θ) = {tanVal}
          </Text>
        </GlassCard>
      ) : null}

      <GlassCard style={styles.panel}>
        <Text style={styles.panelTitle}>Mathematics Equipment Registry ({MATH_TOOLS.length})</Text>
        <View style={styles.toolGrid}>
          {MATH_TOOLS.map((item) => (
            <View key={item.name} style={styles.toolChip}>
              <Text style={styles.toolName}>{item.name}</Text>
              <Text
                style={[
                  styles.toolBadge,
                  { color: item.status === 'INTERACTIVE' ? '#34D399' : '#A1A1B5' },
                ]}
              >
                {item.status}
              </Text>
            </View>
          ))}
        </View>
      </GlassCard>
    </ScrollView>
  );
}

function Stepper({ label, onDec, onInc }: { label: string; onDec: () => void; onInc: () => void }) {
  return (
    <View style={styles.stepper}>
      <Pressable onPress={onDec} style={styles.stepBtn} accessibilityLabel={`Decrease ${label}`}>
        <Text style={styles.stepBtnText}>−</Text>
      </Pressable>
      <Text style={styles.stepVal}>{label}</Text>
      <Pressable onPress={onInc} style={styles.stepBtn} accessibilityLabel={`Increase ${label}`}>
        <Text style={styles.stepBtnText}>+</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12, paddingBottom: 40 },
  heroCard: { paddingVertical: 14 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroTitle: { fontFamily: FONT_FAMILIES.displayBold, fontSize: 16, color: KAMUI_NIGHTFALL.colors.textPrimary, letterSpacing: 1 },
  heroSub: { fontFamily: FONT_FAMILIES.body, fontSize: 12, color: KAMUI_NIGHTFALL.colors.textSecondary, marginTop: 2 },
  tabRow: { gap: 8, paddingVertical: 2 },
  solidRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tabPill: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: KAMUI_NIGHTFALL.colors.glassStroke,
    backgroundColor: 'rgba(11,11,20,0.75)',
    justifyContent: 'center',
  },
  tabText: { fontFamily: FONT_FAMILIES.nav, fontSize: 12, color: KAMUI_NIGHTFALL.colors.textSecondary },
  tabTextActive: { color: KAMUI_NIGHTFALL.colors.textPrimary },
  panel: { gap: 12 },
  panelTitle: { fontFamily: FONT_FAMILIES.nav, fontSize: 15, color: KAMUI_NIGHTFALL.colors.textPrimary },
  canvas: { borderRadius: 12, backgroundColor: '#0A0B14', borderWidth: 1, borderColor: KAMUI_NIGHTFALL.colors.glassStroke, padding: 6 },
  controlsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stepper: {
    flex: 1,
    minWidth: 120,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: 'rgba(11,11,20,0.75)',
    borderWidth: 1,
    borderColor: KAMUI_NIGHTFALL.colors.glassStroke,
  },
  stepBtn: { width: 32, height: 32, borderRadius: 8, backgroundColor: 'rgba(248,248,252,0.1)', alignItems: 'center', justifyContent: 'center' },
  stepBtnText: { fontSize: 18, color: KAMUI_NIGHTFALL.colors.textPrimary, fontWeight: '700' },
  stepVal: { fontFamily: FONT_FAMILIES.bodySemiBold, fontSize: 12, color: KAMUI_NIGHTFALL.colors.textPrimary },
  readout: { fontFamily: FONT_FAMILIES.bodySemiBold, fontSize: 12.5, color: '#34D399' },
  metricBox: { padding: 12, borderRadius: 10, backgroundColor: 'rgba(11,11,20,0.78)', borderWidth: 1, borderColor: 'rgba(251,191,36,0.4)', gap: 4 },
  metricFormula: { fontFamily: FONT_FAMILIES.displayBold, fontSize: 13, color: '#FBBF24' },
  metricVal: { fontFamily: FONT_FAMILIES.bodySemiBold, fontSize: 13, color: KAMUI_NIGHTFALL.colors.textPrimary },
  toolGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  toolChip: {
    minWidth: 135,
    flex: 1,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: KAMUI_NIGHTFALL.colors.glassStroke,
    backgroundColor: 'rgba(11,11,20,0.68)',
    gap: 2,
  },
  toolName: { fontFamily: FONT_FAMILIES.bodySemiBold, fontSize: 12, color: KAMUI_NIGHTFALL.colors.textPrimary },
  toolBadge: { fontFamily: FONT_FAMILIES.nav, fontSize: 10, letterSpacing: 0.6 },
});
