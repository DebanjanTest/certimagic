'use client';

import { firebaseConfig } from '@/firebase/config';
import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

let firebaseApp: FirebaseApp;
let auth: Auth;
let firestore: Firestore;

// This function initializes Firebase and ensures it's a singleton.
function initializeFirebase() {
  if (!getApps().length) {
    try {
      // Use environment variables provided by Firebase App Hosting
      firebaseApp = initializeApp();
    } catch (e) {
      if (process.env.NODE_ENV === 'production') {
        console.warn('Automatic Firebase initialization failed, falling back to config object.', e);
      }
      // Fallback for local development
      firebaseApp = initializeApp(firebaseConfig);
    }
  } else {
    firebaseApp = getApp();
  }
  auth = getAuth(firebaseApp);
  firestore = getFirestore(firebaseApp);
}

// Initialize Firebase on module load
initializeFirebase();

const getSdks = () => ({
  firebaseApp,
  auth,
  firestore,
});

export { firebaseApp, auth, firestore, getSdks, initializeFirebase as reinitializeFirebase };

export * from './provider';
export * from './client-provider';
export * from './firestore/use-collection';
export * from './firestore/use-doc';
export * from './non-blocking-updates';
export * from './non-blocking-login';
export * from './errors';
export * from './error-emitter';