import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { THEME } from '@/constants/theme';

export interface AuthTextInputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  icon: keyof typeof Ionicons.glyphMap;
  error?: string;
  isPassword?: boolean;
}

/**
 * Glassmorphic text input with focus border highlight, optional password toggle, and error state.
 */
export function AuthTextInput({
  label,
  icon,
  error,
  isPassword = false,
  ...rest
}: AuthTextInputProps) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(isPassword);

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}

      <View
        style={[
          styles.inputBox,
          focused && styles.inputFocused,
          Boolean(error) && styles.inputError,
        ]}
      >
        <Ionicons
          name={icon}
          size={18}
          color={
            error
              ? THEME.colors.error
              : focused
                ? THEME.colors.crimsonGlow
                : THEME.colors.silverMuted
          }
        />

        <TextInput
          placeholderTextColor={THEME.colors.textMuted}
          secureTextEntry={isPassword ? hidden : false}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={styles.input}
          {...rest}
        />

        {isPassword ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            onPress={() => setHidden((prev) => !prev)}
            hitSlop={8}
          >
            <Ionicons
              name={hidden ? 'eye-off-outline' : 'eye-outline'}
              size={19}
              color={THEME.colors.silverMuted}
            />
          </Pressable>
        ) : null}
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 5,
  },
  label: {
    color: THEME.colors.silver,
    fontFamily: THEME.fonts.navMedium,
    fontSize: 12,
    letterSpacing: 0.6,
    marginLeft: 2,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: THEME.spacing.sm,
    backgroundColor: 'rgba(8, 7, 13, 0.72)',
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    paddingHorizontal: 14,
    height: 50,
  },
  inputFocused: {
    borderColor: THEME.colors.crimsonGlow,
    backgroundColor: 'rgba(18, 12, 26, 0.88)',
  },
  inputError: {
    borderColor: THEME.colors.error,
  },
  input: {
    flex: 1,
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.body,
    fontSize: 15,
  },
  errorText: {
    color: THEME.colors.error,
    fontFamily: THEME.fonts.body,
    fontSize: 12,
    marginLeft: 2,
  },
});
