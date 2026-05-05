
import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, initializeFirestore, type Firestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID
};

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

// Only initialize if the config is valid
if (firebaseConfig.apiKey && firebaseConfig.projectId) {
    try {
        app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
        auth = getAuth(app);
        // Client: prefer long-polling to reduce flaky WebChannel disconnects behind some proxies/VPNs.
        // Server / SSR: plain getFirestore is enough.
        if (typeof window !== "undefined") {
          try {
            db = initializeFirestore(app, { experimentalForceLongPolling: true });
          } catch {
            db = getFirestore(app);
          }
        } else {
          db = getFirestore(app);
        }
    } catch (e) {
        console.error("Failed to initialize Firebase", e);
    }
} else {
    // This warning will appear in the server logs during SSR and in the browser console.
    console.warn("Firebase configuration is missing in .env file. Firebase features will be disabled.");
}

export { app, auth, db };
