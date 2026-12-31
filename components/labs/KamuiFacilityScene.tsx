import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Polygon,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

import { GlassCard } from '@/components/cards';
import { PrimaryButton } from '@/components/common';
import {
  FACILITY_ROOMS,
  FACILITY_ROOM_LIST,
  type FacilityHotspot,
} from '@/components/labs/facilityRooms';
import type { LabSubject } from '@/components/labs/masterAssetInventory';
import { THEME } from '@/constants/theme';

export interface KamuiFacilitySceneProps {
  initialLab?: LabSubject;
  onEnterLab?: (lab: LabSubject) => void;
}

export function KamuiFacilityScene({
  initialLab = 'physics',
  onEnterLab,
}: KamuiFacilitySceneProps) {
  const [activeLab, setActiveLab] = useState<LabSubject>(initialLab);
  const [selectedHotspot, setSelectedHotspot] = useState<FacilityHotspot | null>(null);
  const [zoom, setZoom] = useState<1 | 1.2 | 1.4>(1);

  const room = FACILITY_ROOMS[activeLab];
  const hotspot = selectedHotspot ?? room.hotspots[0];

  const handleSelectLab = (id: LabSubject) => {
    setActiveLab(id);
    setSelectedHotspot(null);
    setZoom(1);
  };

  return (
    <GlassCard style={styles.card}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>{room.signage}</Text>
          <Text style={styles.sub}>{room.subtitle}</Text>
        </View>
        <Pressable
          onPress={() => setZoom((z) => (z === 1 ? 1.2 : z === 1.2 ? 1.4 : 1))}
          style={styles.zoomBtn}
          accessibilityRole="button"
        >
          <Text style={styles.zoomText}>Zoom {zoom}×</Text>
        </Pressable>
      </View>

      {/* Single-Room Lazy Switcher (only 1 interior mounted at a time) */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip}>
        {FACILITY_ROOM_LIST.map((r) => (
          <Pressable
            key={r.id}
            onPress={() => handleSelectLab(r.id)}
            style={[
              styles.chip,
              activeLab === r.id && { borderColor: r.accentColor, backgroundColor: `${r.accentColor}24` },
            ]}
          >
            <Text style={styles.chipText}>{r.id.toUpperCase()}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* 2.5D Perspective Architectural Room SVG */}
      <View style={styles.viewport}>
        <View style={{ transform: [{ scale: zoom }] }}>
          <Svg width="100%" height={176} viewBox="0 0 300 176">
            <Defs>
              <LinearGradient id="lightCone" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor={room.accentColor} stopOpacity="0.28" />
                <Stop offset="100%" stopColor={room.accentColor} stopOpacity="0.0" />
              </LinearGradient>
            </Defs>

            {/* Back Wall */}
            <Rect x={24} y={14} width={252} height={92} fill={room.wallTint} stroke="#2a2438" strokeWidth={1.2} />
            {/* Left & Right Perspective Walls */}
            <Polygon points="0,0 24,14 24,106 0,176" fill="#0e0b14" stroke="#231d30" strokeWidth={1} />
            <Polygon points="300,0 276,14 276,106 300,176" fill="#0e0b14" stroke="#231d30" strokeWidth={1} />
            {/* Reflective Perspective Floor */}
            <Polygon points="24,106 276,106 300,176 0,176" fill={room.floorTint} />
            {/* Floor grid lines */}
            {[60, 105, 150, 195, 240].map((bx, i) => (
              <Line key={`fg-${i}`} x1={bx} y1={106} x2={bx + (bx - 150) * 0.28} y2={176} stroke="#2c2640" strokeWidth={0.8} />
            ))}
            <Line x1={12} y1={134} x2={288} y2={134} stroke="#252036" strokeWidth={0.8} />

            {/* Overhead Light Strips & Cones */}
            <Rect x={60} y={16} width={64} height={4} rx={2} fill="#e2e8f0" opacity={0.85} />
            <Rect x={176} y={16} width={64} height={4} rx={2} fill="#e2e8f0" opacity={0.85} />
            <Polygon points="60,20 124,20 144,106 40,106" fill="url(#lightCone)" />
            <Polygon points="176,20 240,20 260,106 156,106" fill="url(#lightCone)" />

            {/* Glass Partition & Scientific Wall Monitors */}
            <Rect x={38} y={32} width={66} height={36} rx={3} fill="rgba(56,189,248,0.08)" stroke={room.accentColor} strokeWidth={1} />
            <Rect x={116} y={30} width={68} height={28} rx={3} fill="#080b12" stroke="#475569" strokeWidth={1} />
            <SvgText x={150} y={47} textAnchor="middle" fill={room.accentColor} fontSize={7} fontWeight="bold">
              {room.id.toUpperCase()} TELEMETRY
            </SvgText>
            <Rect x={196} y={32} width={66} height={36} rx={3} fill="rgba(255,255,255,0.04)" stroke="#475569" strokeWidth={1} />

            {/* Laboratory Workbench */}
            <Polygon points="44,98 256,98 270,126 30,126" fill="#1e1b29" stroke="#3f3856" strokeWidth={1.2} />
            <Rect x={44} y={126} width={212} height={18} fill="#14111c" stroke="#2c263e" strokeWidth={1} />

            {/* Interactive Equipment Hotspots */}
            {room.hotspots.map((hs) => {
              const isSel = hotspot.id === hs.id;
              return (
                <React.Fragment key={hs.id}>
                  <Circle
                    cx={hs.x}
                    cy={hs.y}
                    r={isSel ? 11 : 8}
                    fill={`${room.accentColor}${isSel ? '66' : '33'}`}
                    stroke={isSel ? '#ffffff' : room.accentColor}
                    strokeWidth={isSel ? 2 : 1.4}
                    onPress={() => setSelectedHotspot(hs)}
                  />
                  <Circle cx={hs.x} cy={hs.y} r={3} fill="#ffffff" />
                  <SvgText
                    x={hs.x}
                    y={hs.y + 19}
                    textAnchor="middle"
                    fill={isSel ? '#ffffff' : '#cbd5e1'}
                    fontSize={7}
                  >
                    {hs.label}
                  </SvgText>
                </React.Fragment>
              );
            })}

            <SvgText x={150} y={168} textAnchor="middle" fill="#64748b" fontSize={7}>
              Lighting: {room.lightingLabel} • 2.5D Vector Fallback (No WebGL Required)
            </SvgText>
          </Svg>
        </View>
      </View>

      {/* Selected Hotspot Details */}
      <View style={styles.hotspotBox}>
        <Text style={[styles.hotspotTitle, { color: room.accentColor }]}>
          {hotspot.label} ({hotspot.assetId})
        </Text>
        <Text style={styles.hotspotDesc}>{hotspot.description}</Text>
      </View>

      {onEnterLab ? (
        <PrimaryButton
          title={`Enter ${room.id.toUpperCase()} Workspace`}
          onPress={() => onEnterLab(room.id)}
        />
      ) : null}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: 10 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  eyebrow: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: 12, letterSpacing: 0.8 },
  sub: { color: THEME.colors.textMuted, fontFamily: THEME.fonts.body, fontSize: 10 },
  zoomBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  zoomText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
  strip: { maxHeight: 36 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginRight: 6,
  },
  chipText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 10 },
  viewport: {
    borderRadius: 12,
    backgroundColor: '#07050a',
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
    overflow: 'hidden',
  },
  hotspotBox: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 3,
  },
  hotspotTitle: { fontFamily: THEME.fonts.nav, fontSize: 11 },
  hotspotDesc: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: 11 },
});
