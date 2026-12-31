import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ErrorMessage, PrimaryButton, SecondaryButton } from '@/components/common';
import { THEME } from '@/constants/theme';
import { trainingGroundService } from '@/services/api/trainingGroundService';

type Dir = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

const OBSTACLES = new Set(['1,1', '2,1', '2,3', '3,3']);
const GOAL = { x: 4, y: 4 };

export function MazeRoboticsBoard({
  paused,
  onComplete,
}: {
  paused: boolean;
  onComplete: (score: number, maxScore: number) => void;
}) {
  const [queue, setQueue] = useState<Dir[]>(['RIGHT', 'RIGHT', 'DOWN']);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [status, setStatus] = useState('Program moves to reach ★ (4,4) avoiding crimson walls.');

  const runMaze = () => {
    if (paused) return;
    let cx = 0;
    let cy = 0;
    for (const step of queue) {
      let nx = cx;
      let ny = cy;
      if (step === 'UP') ny -= 1;
      if (step === 'DOWN') ny += 1;
      if (step === 'LEFT') nx -= 1;
      if (step === 'RIGHT') nx += 1;
      if (nx < 0 || nx > 4 || ny < 0 || ny > 4 || OBSTACLES.has(`${nx},${ny}`)) {
        setPos({ x: cx, y: cy });
        setStatus(`Obstacle/boundary hit near (${nx},${ny})! Adjust instructions.`);
        return;
      }
      cx = nx;
      cy = ny;
    }
    setPos({ x: cx, y: cy });
    if (cx === GOAL.x && cy === GOAL.y) {
      setStatus('Goal reached cleanly!');
      onComplete(4, 4);
    } else {
      setStatus(`Stopped at (${cx},${cy}). Goal is (4,4). Add more steps!`);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.meta}>{status}</Text>

      <View style={styles.mazeGrid}>
        {Array.from({ length: 25 }, (_, i) => {
          const x = i % 5;
          const y = Math.floor(i / 5);
          const isBot = pos.x === x && pos.y === y;
          const isGoal = GOAL.x === x && GOAL.y === y;
          const isWall = OBSTACLES.has(`${x},${y}`);
          return (
            <View
              key={`${x}-${y}`}
              style={[
                styles.mazeCell,
                isWall && styles.mazeWall,
                isGoal && styles.mazeGoal,
                isBot && styles.mazeBot,
              ]}
            >
              <Text style={styles.cellTxt}>
                {isBot ? '🤖' : isGoal ? '★' : isWall ? '■' : ''}
              </Text>
            </View>
          );
        })}
      </View>

      <View style={styles.dirRow}>
        {(['UP', 'DOWN', 'LEFT', 'RIGHT'] as const).map((d) => (
          <Pressable
            key={d}
            onPress={() => setQueue((prev) => [...prev, d])}
            style={styles.dirBtn}
          >
            <Text style={styles.dirTxt}>+ {d}</Text>
          </Pressable>
        ))}
        <Pressable onPress={() => setQueue([])} style={styles.dirBtn}>
          <Ionicons name="trash-outline" size={14} color={THEME.colors.error} />
        </Pressable>
      </View>

      <Text style={styles.queueText}>Queue ({queue.length}): {queue.join(' → ') || 'Empty'}</Text>
      <PrimaryButton title="Execute Robot Path" onPress={runMaze} />
    </View>
  );
}

const SCRAMBLED_BLOCKS = [
  'print("Shinobi Power:", total)',
  'total = sum(scores)',
  'scores = [10, 20, 30]',
];
const EXPECTED_ORDER = [
  'scores = [10, 20, 30]',
  'total = sum(scores)',
  'print("Shinobi Power:", total)',
];

export function CodingArcadeBoard({
  onComplete,
}: {
  onComplete: (score: number, maxScore: number) => void;
}) {
  const [arranged, setArranged] = useState<string[]>([]);
  const [output, setOutput] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  const handleRunBlocks = async () => {
    setRunning(true);
    setErrorText(null);
    const code = arranged.join('\n');
    try {
      const res = await trainingGroundService.runCode('python', code);
      setOutput(res.stdout || res.stderr);
      const exact = arranged.length === EXPECTED_ORDER.length && arranged.every((l, i) => l === EXPECTED_ORDER[i]);
      if (exact && !res.stderr) {
        onComplete(3, 3);
      }
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to execute code blocks.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.meta}>
        Code Ninja: Tap blocks in logical Python order, then run in the isolated sandbox!
      </Text>
      <View style={{ gap: 6 }}>
        {SCRAMBLED_BLOCKS.map((blk) => (
          <Pressable
            key={blk}
            onPress={() => {
              if (!arranged.includes(blk)) setArranged((prev) => [...prev, blk]);
            }}
            style={[styles.codeBlock, arranged.includes(blk) && styles.codeBlockUsed]}
          >
            <Text style={styles.codeTxt}>{blk}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.codePreview}>
        <Text style={styles.codeTxt}>{arranged.join('\n') || '# Tap blocks above to build code'}</Text>
      </View>

      {errorText ? <ErrorMessage message={errorText} /> : null}
      {output ? <Text style={styles.outputTxt}>Output: {output}</Text> : null}

      <View style={styles.dirRow}>
        <PrimaryButton
          title={running ? 'Running...' : 'Run in Python Sandbox'}
          onPress={() => void handleRunBlocks()}
          style={{ flex: 1 }}
        />
        <SecondaryButton title="Clear" onPress={() => { setArranged([]); setOutput(null); }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  meta: { color: THEME.colors.textSecondary, fontFamily: THEME.fonts.body, fontSize: THEME.fontSizes.xs },
  mazeGrid: { flexDirection: 'row', flexWrap: 'wrap', width: 220, alignSelf: 'center', gap: 4 },
  mazeCell: {
    width: 40,
    height: 40,
    borderRadius: 6,
    backgroundColor: THEME.colors.charcoal,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mazeWall: { backgroundColor: THEME.colors.crimsonMuted, borderColor: THEME.colors.crimsonGlow },
  mazeGoal: { backgroundColor: THEME.colors.warningMuted, borderColor: THEME.colors.gold },
  mazeBot: { backgroundColor: THEME.colors.purpleMuted, borderColor: THEME.colors.purpleGlow },
  cellTxt: { color: THEME.colors.textPrimary, fontSize: 15 },
  dirRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  dirBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  dirTxt: { color: THEME.colors.textPrimary, fontFamily: THEME.fonts.nav, fontSize: 11 },
  queueText: { color: THEME.colors.purpleGlow, fontFamily: THEME.fonts.body, fontSize: 11 },
  codeBlock: {
    padding: 10,
    borderRadius: 8,
    backgroundColor: THEME.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: THEME.colors.purpleBorder,
  },
  codeBlockUsed: { opacity: 0.45 },
  codePreview: {
    padding: 10,
    borderRadius: 8,
    backgroundColor: THEME.colors.deepBlack,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
  },
  codeTxt: { color: '#A7F3D0', fontFamily: 'monospace', fontSize: 12 },
  outputTxt: { color: THEME.colors.success, fontFamily: 'monospace', fontSize: 12 },
});
