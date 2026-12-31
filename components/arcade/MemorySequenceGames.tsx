import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';

interface MemoryCard {
  id: number;
  pairId: string;
  label: string;
}

const MEMORY_CARDS: MemoryCard[] = [
  { id: 0, pairId: 'na', label: 'Na' },
  { id: 1, pairId: 'h2o', label: 'H₂O' },
  { id: 2, pairId: 'na', label: 'Sodium' },
  { id: 3, pairId: 'newton', label: 'F = ma' },
  { id: 4, pairId: 'h2o', label: 'Water' },
  { id: 5, pairId: 'pi', label: 'π' },
  { id: 6, pairId: 'newton', label: 'Newton 2nd' },
  { id: 7, pairId: 'pi', label: '3.1416' },
];

export function MemoryMatchBoard({
  paused,
  onComplete,
}: {
  paused: boolean;
  onComplete: (score: number, maxScore: number) => void;
}) {
  const [flippedIds, setFlippedIds] = useState<number[]>([]);
  const [matchedPairs, setMatchedPairs] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);

  const handleTap = (card: MemoryCard) => {
    if (paused || flippedIds.length >= 2 || flippedIds.includes(card.id) || matchedPairs.includes(card.pairId)) {
      return;
    }
    const nextFlipped = [...flippedIds, card.id];
    setFlippedIds(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const first = MEMORY_CARDS.find((c) => c.id === nextFlipped[0])!;
      const second = MEMORY_CARDS.find((c) => c.id === nextFlipped[1])!;
      if (first.pairId === second.pairId) {
        const nextMatched = [...matchedPairs, first.pairId];
        setMatchedPairs(nextMatched);
        setFlippedIds([]);
        if (nextMatched.length === 4) {
          const score = Math.max(2, 6 - Math.max(0, moves - 4));
          onComplete(score, 6);
        }
      } else {
        setTimeout(() => setFlippedIds([]), 650);
      }
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.meta}>
        Matches: {matchedPairs.length}/4 • Moves: {moves}
      </Text>
      <View style={styles.grid}>
        {MEMORY_CARDS.map((card) => {
          const revealed = flippedIds.includes(card.id) || matchedPairs.includes(card.pairId);
          return (
            <Pressable
              key={card.id}
              onPress={() => handleTap(card)}
              style={[
                styles.memCard,
                revealed && styles.memCardOpen,
                matchedPairs.includes(card.pairId) && styles.memCardMatched,
              ]}
            >
              <Text style={styles.memText}>{revealed ? card.label : '?'}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const PADS = [
  { id: 0, label: 'Crimson', color: THEME.colors.crimsonGlow },
  { id: 1, label: 'Kamui', color: THEME.colors.purpleGlow },
  { id: 2, label: 'Solar', color: THEME.colors.gold },
  { id: 3, label: 'Azure', color: THEME.colors.cyan },
];

export function SequenceMasterBoard({
  paused,
  onComplete,
}: {
  paused: boolean;
  onComplete: (score: number, maxScore: number) => void;
}) {
  const [targetSeq, setTargetSeq] = useState<number[]>([0, 1, 2]);
  const [userSeq, setUserSeq] = useState<number[]>([]);
  const [round, setRound] = useState(1);
  const [showing, setShowing] = useState(true);
  const [status, setStatus] = useState('Memorize the sequence order, then tap Play!');

  const handleTapPad = (padId: number) => {
    if (paused || showing) return;
    const next = [...userSeq, padId];
    setUserSeq(next);
    const idx = next.length - 1;
    if (next[idx] !== targetSeq[idx]) {
      onComplete(Math.max(0, round - 1), 3);
      return;
    }
    if (next.length === targetSeq.length) {
      if (round >= 3) {
        onComplete(3, 3);
      } else {
        const nextRound = round + 1;
        setRound(nextRound);
        setTargetSeq([...targetSeq, (round * 2 + 1) % 4]);
        setUserSeq([]);
        setShowing(true);
        setStatus(`Round ${nextRound}: Memorize the updated sequence!`);
      }
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.meta}>Round {round}/3 • {status}</Text>
      {showing ? (
        <View style={styles.seqPreview}>
          <Text style={styles.seqText}>
            Sequence: {targetSeq.map((id) => PADS[id].label).join(' → ')}
          </Text>
          <PrimaryButton
            title="Ready — Hide & Repeat"
            onPress={() => {
              setShowing(false);
              setStatus('Tap the pads in exact order!');
            }}
          />
        </View>
      ) : (
        <View style={styles.padGrid}>
          {PADS.map((p) => (
            <Pressable
              key={p.id}
              onPress={() => handleTapPad(p.id)}
              style={[styles.padBtn, { borderColor: p.color }]}
            >
              <Text style={[styles.padLabel, { color: p.color }]}>{p.label}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  meta: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.nav, fontSize: THEME.fontSizes.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  memCard: {
    width: '23%',
    height: 64,
    borderRadius: 10,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    justifyContent: 'center',
    alignItems: 'center',
  },
  memCardOpen: { backgroundColor: THEME.colors.purpleMuted, borderColor: THEME.colors.purpleGlow },
  memCardMatched: { backgroundColor: THEME.colors.successMuted, borderColor: THEME.colors.success },
  memText: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.displayBold, fontSize: 12, textAlign: 'center' },
  seqPreview: { gap: 10, padding: 12, borderRadius: 12, backgroundColor: THEME.colors.charcoal },
  seqText: { color: THEME.colors.gold, fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.sm },
  padGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  padBtn: {
    width: '48%',
    height: 68,
    borderRadius: 12,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  padLabel: { fontFamily: THEME.fonts.displayBold, fontSize: THEME.fontSizes.md },
});
