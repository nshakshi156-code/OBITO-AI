import { Platform, TurboModuleRegistry } from 'react-native';
import {
  type GoogleSignInOutcome, readGoogleOAuthConfig, signInWithGoogleIdToken,
  signInWithGoogleWeb, validateGoogleOAuthConfig,
} from './googleAuth';

export function supportsGoogleSignIn() {
  return Platform.OS === 'web' || (Platform.OS === 'android' &&
    validateGoogleOAuthConfig().androidReady && !!TurboModuleRegistry.get('RNGoogleSignin'));
}

export async function signInWithGoogle(): Promise<GoogleSignInOutcome> {
  if (Platform.OS === 'web') return signInWithGoogleWeb();
  if (!supportsGoogleSignIn()) return { status: 'unavailable', message: 'Google sign-in is unavailable in this build.' };
  const { GoogleSignin, isSuccessResponse } = await import('@react-native-google-signin/google-signin');
  GoogleSignin.configure({ webClientId: readGoogleOAuthConfig().webClientId });
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const response = await GoogleSignin.signIn();
  if (!isSuccessResponse(response)) return { status: 'cancelled', message: 'Sign-in cancelled.' };
  if (!response.data.idToken) throw new Error('Google did not return a sign-in token. Check Android OAuth configuration.');
  return signInWithGoogleIdToken(response.data.idToken);
}
