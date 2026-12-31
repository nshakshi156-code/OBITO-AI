import { useRouter } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { KamuiCinematicBackground } from '@/components/animations';
import { GlowingCard } from '@/components/cards';
import {
  CustomHeader,
  PrimaryButton,
  ScreenContainer,
} from '@/components/common';
import { FONT_FAMILIES, THEME } from '@/constants/theme';

export default function PasswordResetSuccessScreen() {
  const router = useRouter();

  return (
    <ScreenContainer>
      <KamuiCinematicBackground atmosphere="login" />
      <CustomHeader
        title="PASSWORD UPDATED"
        subtitle="Credentials Successfully Restored"
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        <GlowingCard>
          <Text style={styles.title}>Access restored</Text>
          <Text style={styles.subtitle}>
            Your password has been updated successfully. You can now sign in with your new password.
          </Text>

          <PrimaryButton
            title="Back to Login"
            onPress={() => router.replace('/auth')}
            style={styles.btn}
          />
        </GlowingCard>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40, width: '100%', maxWidth: 480, alignSelf: 'center' },
  title: {
    fontFamily: FONT_FAMILIES.display,
    fontSize: 22,
    color: THEME.colors.success,
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: FONT_FAMILIES.body,
    fontSize: 14,
    color: THEME.colors.textSecondary,
    marginBottom: 20,
  },
  btn: { marginTop: 8 },
});
