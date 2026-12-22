import { initializeApp, type FirebaseApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider, CustomProvider } from 'firebase/app-check';
import { getAuth, connectAuthEmulator, type Auth } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, type Firestore } from 'firebase/firestore';
import { getFunctions, connectFunctionsEmulator, type Functions } from 'firebase/functions';
import { Capacitor } from '@capacitor/core';
import { FirebaseAppCheck } from '@capacitor-firebase/app-check';

const keys = ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_APP_ID'] as const;
export const firebaseReady = keys.every((key) => Boolean(import.meta.env[key]));
export const missingFirebaseKeys = keys.filter((key) => !import.meta.env[key]);

export const isEmulator = Boolean(import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true' && import.meta.env.DEV);

let app: FirebaseApp | undefined;
if (firebaseReady) {
  app = initializeApp({
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
  });

  if (!isEmulator) {
    if (Capacitor.isNativePlatform() && import.meta.env.VITE_ENABLE_APP_CHECK === 'true') {
      try {
        FirebaseAppCheck.initialize({ isTokenAutoRefreshEnabled: true })
          .then(() => {
            initializeAppCheck(app!, {
              provider: new CustomProvider({
                getToken: async () => {
                  try {
                    const { token } = await FirebaseAppCheck.getToken();
                    if (!token) return { token: '', expireTimeMillis: 0 };
                    const parts = token.split('.');
                    if (parts.length > 1) {
                      const payload = JSON.parse(atob(parts[1])) as { exp?: number };
                      return { token, expireTimeMillis: (payload.exp || 0) * 1000 };
                    }
                    return { token, expireTimeMillis: Date.now() + 3600000 };
                  } catch {
                    return { token: '', expireTimeMillis: 0 };
                  }
                },
              }),
              isTokenAutoRefreshEnabled: true,
            });
          })
          .catch(() => {});
      } catch {
        // App Check optional
      }
    } else if (import.meta.env.VITE_FIREBASE_APPCHECK_SITE_KEY) {
      try {
        initializeAppCheck(app, {
          provider: new ReCaptchaV3Provider(import.meta.env.VITE_FIREBASE_APPCHECK_SITE_KEY),
          isTokenAutoRefreshEnabled: true,
        });
      } catch {
        // ReCaptcha optional
      }
    }
  }
}

export const auth: Auth | null = app ? getAuth(app) : null;
export const db: Firestore | null = app ? getFirestore(app) : null;
export const functions: Functions | null = app ? getFunctions(app, import.meta.env.VITE_FUNCTIONS_REGION || 'asia-south1') : null;

if (isEmulator && app) {
  const host = typeof window !== 'undefined' && window.location.hostname ? window.location.hostname : '127.0.0.1';
  if (auth) connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  if (db) connectFirestoreEmulator(db, host, 8080);
  if (functions) connectFunctionsEmulator(functions, host, 5001);
}
