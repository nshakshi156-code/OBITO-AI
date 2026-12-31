import React from 'react';
import {
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { usePathname } from 'expo-router';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { DimensionalParticles } from '@/components/animations/DimensionalParticles';
import { DesktopSidebar } from '@/components/navigation/DesktopSidebar';
import { THEME } from '@/constants/theme';

export interface ScreenContainerProps {
  children: React.ReactNode;
  scrollable?: boolean;
  padded?: boolean;
  withParticles?: boolean;
  edges?: Edge[];
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  className?: string;
}

/**
 * Root safe-area container with atmospheric gradient background and optional dimensional particles.
 */
export function ScreenContainer({
  children,
  scrollable = false,
  padded = true,
  withParticles = false,
  edges = ['top', 'bottom', 'left', 'right'],
  style,
  contentContainerStyle,
  className,
}: ScreenContainerProps) {
  const { width } = useWindowDimensions();
  const pathname = usePathname();
  const showDesktopSidebar =
    width >= 1024 &&
    edges.includes('top') &&
    (pathname.startsWith('/dashboard') || pathname.startsWith('/modules'));

  const body = scrollable ? (
    <ScrollView
      contentContainerStyle={[
        styles.scrollContent,
        padded && styles.padded,
        contentContainerStyle,
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.inner, padded && styles.padded, contentContainerStyle]}>
      {children}
    </View>
  );

  return (
    <SafeAreaView edges={edges} className={className} style={[styles.safeArea, style]}>
      <LinearGradient
        colors={THEME.gradients.atmospheric}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      {withParticles ? <DimensionalParticles /> : null}

      {showDesktopSidebar ? (
        <View style={styles.desktopShell}>
          <DesktopSidebar />
          <View style={styles.desktopMain}>{body}</View>
        </View>
      ) : (
        body
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: THEME.colors.deepBlack,
  },
  inner: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  padded: {
    paddingHorizontal: THEME.spacing.lg,
    paddingVertical: THEME.spacing.md,
  },
  desktopShell: {
    flex: 1,
    flexDirection: 'row',
  },
  desktopMain: {
    flex: 1,
    minWidth: 0,
  },
});
