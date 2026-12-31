import React from 'react';
import { Image, StyleSheet, Text, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';

import { THEME } from '@/constants/theme';

export interface CharacterAvatarProps {
  source?: ImageSourcePropType;
  size?: number;
  ringColor?: string;
  level?: number;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_AVATAR = require('@/assets/images/shinobi-avatar.jpg');

/**
 * Circular shinobi character avatar with glowing crimson/orange ring and optional level badge.
 */
export function CharacterAvatar({
  source = DEFAULT_AVATAR,
  size = 54,
  ringColor = THEME.colors.crimsonGlow,
  level,
  style,
}: CharacterAvatarProps) {
  return (
    <View style={[styles.wrapper, { width: size, height: size }, style]}>
      <View
        style={[
          styles.ring,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderColor: ringColor,
          },
        ]}
      >
        <Image
          source={source}
          style={{
            width: size - 6,
            height: size - 6,
            borderRadius: (size - 6) / 2,
          }}
          resizeMode="cover"
        />
      </View>

      {typeof level === 'number' ? (
        <View style={styles.levelPill}>
          <Text style={styles.levelText}>Lv.{level}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    borderWidth: 2,
    backgroundColor: THEME.colors.charcoal,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  levelPill: {
    position: 'absolute',
    bottom: -4,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.crimson,
    borderWidth: 1,
    borderColor: THEME.colors.orangeGlow,
  },
  levelText: {
    color: THEME.colors.textPrimary,
    fontFamily: THEME.fonts.nav,
    fontSize: 10,
  },
});
