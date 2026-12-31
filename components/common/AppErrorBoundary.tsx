import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/common/PrimaryButton';
import { THEME } from '@/constants/theme';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Root React ErrorBoundary preventing blank-screen crashes on unexpected render errors.
 */
export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.container} accessibilityRole="alert">
          <Text style={styles.eyebrow}>OBITO AI • RECOVERY SHIELD</Text>
          <Text style={styles.title}>Dimensional Shield Activated</Text>
          <Text style={styles.message}>{this.state.message}</Text>
          <PrimaryButton
            title="Recover Screen"
            onPress={() => this.setState({ hasError: false, message: '' })}
          />
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  eyebrow: {
    fontFamily: 'Rajdhani_700Bold',
    fontSize: 12,
    letterSpacing: 2.4,
    color: THEME.colors.purpleGlow,
  },
  title: {
    fontFamily: THEME.typography.display.fontFamily,
    fontSize: 22,
    color: THEME.colors.crimsonGlow,
    textAlign: 'center',
  },
  message: {
    fontFamily: 'Exo2_400Regular',
    fontSize: 14,
    color: THEME.colors.textSecondary,
    textAlign: 'center',
    maxWidth: 420,
    marginBottom: 8,
  },
});
