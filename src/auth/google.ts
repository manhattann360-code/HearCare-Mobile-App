import { Platform } from 'react-native';

let configured = false;

function loadGoogleSignin() {
  // Lazy-require so web / Expo Go / jest don't crash on native module import.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('@react-native-google-signin/google-signin') as typeof import('@react-native-google-signin/google-signin');
}

function getWebClientId(): string {
  const raw = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ?? '';
  return raw.replace(/^GOOGLE_WEB_CLIENT_ID=/i, '').replace(/^EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=/i, '').trim();
}

export function configureGoogleSignIn() {
  if (configured || Platform.OS === 'web') return;
  const webClientId = getWebClientId();
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
  if (!webClientId) {
    if (__DEV__) {
      console.warn(
        '[HearCare Auth] EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID is not set. Add it to hearcare-mobile/.env before testing Google Sign-In.',
      );
    }
    return;
  }
  if (__DEV__) {
    console.log('[HearCare Auth] Configuring GoogleSignin with webClientId:', webClientId);
  }
  try {
    const { GoogleSignin } = loadGoogleSignin();
    GoogleSignin.configure({
      webClientId,
      ...(iosClientId ? { iosClientId } : {}),
      offlineAccess: false,
    });
    configured = true;
  } catch (e) {
    if (__DEV__) console.warn('[HearCare Auth] GoogleSignin.configure failed:', e);
  }
}

export type GoogleSignInOutcome =
  | { status: 'success'; idToken: string }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

export async function signInWithGoogleNative(): Promise<GoogleSignInOutcome> {
  if (Platform.OS === 'web') {
    return {
      status: 'error',
      message: 'Google Sign-In is available in the HearCare mobile app.',
    };
  }

  const webClientId = getWebClientId();
  if (!webClientId) {
    return {
      status: 'error',
      message:
        'Google Sign-In is not configured yet. Please set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID and rebuild the app.',
    };
  }

  configureGoogleSignIn();

  try {
    const { GoogleSignin, isErrorWithCode, statusCodes } = loadGoogleSignin();
    if (Platform.OS === 'android') {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    }
    const response = await GoogleSignin.signIn();
    if (response.type === 'cancelled') {
      return { status: 'cancelled' };
    }
    const idToken = response.data?.idToken ?? (await GoogleSignin.getTokens()).idToken;
    if (!idToken) {
      return {
        status: 'error',
        message: 'Google did not return an ID token. Please verify your Web Client ID configuration.',
      };
    }
    return { status: 'success', idToken };
  } catch (err: any) {
    try {
      const { isErrorWithCode, statusCodes } = loadGoogleSignin();
      if (isErrorWithCode(err)) {
        if (err.code === statusCodes.SIGN_IN_CANCELLED) {
          return { status: 'cancelled' };
        }
        if (err.code === statusCodes.IN_PROGRESS) {
          return { status: 'cancelled' };
        }
        if (err.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
          return {
            status: 'error',
            message: 'Google Play Services is not available or needs an update on this device.',
          };
        }
      }
    } catch {
      /* ignore */
    }
    return {
      status: 'error',
      message: err?.message || 'Could not sign in with Google. Please try again.',
    };
  }
}

export async function signOutGoogleNative(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const { GoogleSignin } = loadGoogleSignin();
    await GoogleSignin.signOut();
  } catch {
    // Safe to ignore when user wasn't signed in via GoogleSignin or running in Expo Go.
  }
}
