import React, { useMemo, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { useCompanionStore } from '@/stores/useCompanionStore';

/**
 * Optional draggable in-app floating OBITO LIVE companion button.
 * Does NOT request Android system overlay permissions.
 */
export function FloatingCompanion() {
  const router = useRouter();
  const floatingEnabled = useCompanionStore((s) => s.floatingEnabled);
  const setFloatingEnabled = useCompanionStore((s) => s.setFloatingEnabled);
  const [pos, setPos] = useState({ right: 16, bottom: 112 });

  const panResponder = useMemo(() => {
    const dragState = {
      currentPos: { right: 16, bottom: 112 },
      dragStart: { right: 16, bottom: 112 },
    };

    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 || Math.abs(g.dy) > 6,
      onPanResponderGrant: () => {
        dragState.dragStart = dragState.currentPos;
      },
      onPanResponderMove: (_, g) => {
        dragState.currentPos = {
          right: Math.max(8, Math.min(280, dragState.dragStart.right - g.dx)),
          bottom: Math.max(88, Math.min(540, dragState.dragStart.bottom - g.dy)),
        };
        setPos(dragState.currentPos);
      },
    });
  }, []);

  if (!floatingEnabled) return null;

  return (
    <View
      {...panResponder.panHandlers}
      style={[styles.wrap, { right: pos.right, bottom: pos.bottom }]}
    >
      <Pressable
        onPress={() => router.push('/modules/obito-live' as never)}
        accessibilityRole="button"
        accessibilityLabel="Open OBITO LIVE companion"
        style={styles.orb}
      >
        <Ionicons name="eye" size={24} color="#F8FAFC" />
      </Pressable>
      <Pressable
        onPress={() => setFloatingEnabled(false)}
        accessibilityLabel="Dismiss floating companion"
        style={styles.dismiss}
      >
        <Ionicons name="close" size={12} color="#F8FAFC" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    zIndex: 40,
  },
  orb: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#E11D36',
    borderWidth: 2,
    borderColor: '#FF304F',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#E11D36',
    shadowOpacity: 0.65,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 10,
  },
  dismiss: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#181B26',
    borderWidth: 1,
    borderColor: 'rgba(248, 250, 252, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
