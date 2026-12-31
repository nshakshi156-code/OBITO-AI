import React from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { KamuiPortal } from '@/components/animations/KamuiPortal';
import { LoadingAnimation } from '@/components/animations/LoadingAnimation';
import { THEME } from '@/constants/theme';
import { useMotionPreferences } from '@/hooks/useMotionPreferences';

export interface LoadingOverlayProps {
  visible: boolean;
  label?: string;
}

/**
 * Full-screen cinematic loading overlay with Kamui portal backdrop and smooth fade.
 */
export function LoadingOverlay({ visible, label = 'Channeling Chakra...' }: LoadingOverlayProps) {
  const { shouldAnimate } = useMotionPreferences();
  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent>
      <Animated.View
        entering={shouldAnimate ? FadeIn.duration(220) : undefined}
        exiting={shouldAnimate ? FadeOut.duration(200) : undefined}
        style={styles.backdrop}
        accessibilityViewIsModal
        accessibilityLabel={label}
      >
        <View style={styles.portalContainer}>
          <KamuiPortal size={200} />
        </View>
        <LoadingAnimation label={label} />
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 11, 15, 0.86)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: THEME.spacing.xl,
  },
  portalContainer: {
    position: 'absolute',
    opacity: 0.35,
  },
});
