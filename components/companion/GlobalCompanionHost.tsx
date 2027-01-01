import React, { useMemo, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePathname, useRouter } from 'expo-router';

import { FONT_FAMILIES } from '@/constants/theme';
import { resolveCompanionRouteContext } from '@/services/companion/companionContextEngine';
import { useCompanionStore } from '@/stores/useCompanionStore';

/**
 * Single persistent application-level OBITO LIVE floating companion host.
 * Mounted once inside `app/_layout.tsx` so navigating across modules never creates
 * duplicate companion instances. Automatically hides on auth, onboarding, settings,
 * owner, and full-screen OBITO LIVE routes. Zero Android overlay permissions used.
 */
export function GlobalCompanionHost() {
  const pathname = usePathname();
  const router = useRouter();
  const { width, height } = useWindowDimensions();

  const floatingEnabled = useCompanionStore((s) => s.floatingEnabled);
  const setFloatingEnabled = useCompanionStore((s) => s.setFloatingEnabled);
  const savedX = useCompanionStore((s) => s.floatingX);
  const savedY = useCompanionStore((s) => s.floatingY);
  const setFloatingPosition = useCompanionStore((s) => s.setFloatingPosition);

  const [menuOpen, setMenuOpen] = useState(false);
  const [pos, setPos] = useState({
    right: savedX > 0 ? Math.min(width - 72, savedX) : 16,
    bottom: savedY > 0 ? Math.min(height - 160, savedY) : 112,
  });

  const ctx = useMemo(() => resolveCompanionRouteContext(pathname), [pathname]);

  const panResponder = useMemo(() => {
    const dragState = {
      currentPos: {
        right: savedX > 0 ? Math.min(width - 72, savedX) : 16,
        bottom: savedY > 0 ? Math.min(height - 160, savedY) : 112,
      },
      dragOrigin: {
        right: savedX > 0 ? Math.min(width - 72, savedX) : 16,
        bottom: savedY > 0 ? Math.min(height - 160, savedY) : 112,
      },
    };

    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 || Math.abs(g.dy) > 6,
      onPanResponderGrant: () => {
        dragState.dragOrigin = dragState.currentPos;
      },
      onPanResponderMove: (_, g) => {
        dragState.currentPos = {
          right: Math.max(10, Math.min(width - 70, dragState.dragOrigin.right - g.dx)),
          bottom: Math.max(88, Math.min(height - 140, dragState.dragOrigin.bottom - g.dy)),
        };
        setPos(dragState.currentPos);
      },
      onPanResponderRelease: () => {
        setFloatingPosition(dragState.currentPos.right, dragState.currentPos.bottom);
      },
    });
  }, [height, savedX, savedY, setFloatingPosition, width]);

  if (!floatingEnabled || ctx.isRestrictedScreen) {
    return null;
  }

  return (
    <View
      {...panResponder.panHandlers}
      style={[styles.host, { right: pos.right, bottom: pos.bottom }]}
    >
      {menuOpen ? (
        <View style={styles.menuCard}>
          <Text style={styles.menuTitle}>
            {ctx.isFormalAssessment ? 'EXAM MODE (QUIET)' : `OBITO LIVE • ${ctx.module.toUpperCase().replace('_', ' ')}`}
          </Text>
          <Pressable
            onPress={() => {
              setMenuOpen(false);
              router.push('/modules/obito-live' as never);
            }}
            style={styles.menuItem}
          >
            <Ionicons name="expand-outline" size={14} color="#F8FAFC" />
            <Text style={styles.menuItemText}>Open Full Screen</Text>
          </Pressable>
          {!ctx.isFormalAssessment ? (
            <Pressable
              onPress={() => {
                setMenuOpen(false);
                router.push('/modules/sharingan-ai' as never);
              }}
              style={styles.menuItem}
            >
              <Ionicons name="easel-outline" size={14} color="#C4B5FD" />
              <Text style={styles.menuItemText}>Visual Classroom</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => {
              setMenuOpen(false);
              setFloatingEnabled(false);
            }}
            style={styles.menuItem}
          >
            <Ionicons name="eye-off-outline" size={14} color="#FF304F" />
            <Text style={[styles.menuItemText, { color: '#FF304F' }]}>Hide Companion</Text>
          </Pressable>
        </View>
      ) : null}

      <Pressable
        onPress={() => setMenuOpen((v) => !v)}
        onLongPress={() => router.push('/modules/obito-live' as never)}
        accessibilityRole="button"
        accessibilityLabel="OBITO LIVE global companion"
        style={[styles.orb, ctx.isFormalAssessment && styles.examOrb]}
      >
        <Ionicons
          name={ctx.isFormalAssessment ? 'shield-checkmark-outline' : 'eye'}
          size={24}
          color="#F8FAFC"
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    zIndex: 80,
    alignItems: 'flex-end',
    gap: 8,
  },
  orb: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#EC153B',
    borderWidth: 2,
    borderColor: '#FF304F',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#EC153B',
    shadowOpacity: 0.65,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 12,
  },
  examOrb: {
    backgroundColor: '#181B26',
    borderColor: '#8B5CF6',
  },
  menuCard: {
    minWidth: 184,
    borderRadius: 14,
    backgroundColor: 'rgba(16, 18, 27, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(236, 21, 59, 0.45)',
    padding: 8,
    gap: 4,
  },
  menuTitle: {
    fontFamily: FONT_FAMILIES.nav,
    fontSize: 9.5,
    letterSpacing: 1.2,
    color: '#ADB5C5',
    paddingHorizontal: 8,
    paddingBottom: 4,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 38,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  menuItemText: {
    fontFamily: FONT_FAMILIES.bodyMedium,
    fontSize: 12.5,
    color: '#F8FAFC',
  },
});
