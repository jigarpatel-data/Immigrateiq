
import { auth } from "./firebase";
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  type User
} from "firebase/auth";

type AuthResult = {
  user?: User | null;
  error?: string | null;
};

/** Maps Firebase Auth error codes to clearer messages (especially network / config issues). */
function formatAuthError(error: unknown): string {
  const err = error as { code?: string; message?: string } | undefined;
  const code = err?.code ?? "";
  const raw = err?.message ?? "Something went wrong. Please try again.";

  switch (code) {
    case "auth/network-request-failed":
      return (
        "Network error: sign-in could not reach Google. Check your internet connection, VPN, or firewall. " +
        "If this only happens on your deployed site, add your domain under Firebase Console → Authentication → Settings → Authorized domains, " +
        "and confirm NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN matches your Firebase project (e.g. your-project.firebaseapp.com)."
      );
    case "auth/popup-blocked":
      return "The sign-in pop-up was blocked. Allow pop-ups for this site and try again.";
    case "auth/popup-closed-by-user":
      return "Sign-in was cancelled.";
    case "auth/unauthorized-domain":
      return "This domain is not allowed for sign-in. Add it in Firebase Console → Authentication → Settings → Authorized domains.";
    case "auth/operation-not-allowed":
      return "This sign-in method is not enabled. Enable Email/Password or Google in Firebase Console → Authentication → Sign-in method.";
    case "auth/too-many-requests":
      return "Too many attempts. Wait a few minutes and try again.";
    case "auth/user-disabled":
      return "This account has been disabled.";
    default:
      return raw;
  }
}

export async function handleSignUp(email: string, password: string): Promise<AuthResult> {
  if (!auth) return { error: "Firebase is not configured." };
  try {
    await setPersistence(auth, browserLocalPersistence);
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    // Send verification email but don't block login
    await sendEmailVerification(userCredential.user);
    return { user: userCredential.user, error: null };
  } catch (error: unknown) {
    const err = error as { code?: string };
    if (err.code === "auth/email-already-in-use") {
      return { error: "An account with this email address already exists." };
    }
    return { error: formatAuthError(error) };
  }
}

export async function handleSignIn(email: string, password: string): Promise<AuthResult> {
  if (!auth) return { error: "Firebase is not configured." };
  try {
    await setPersistence(auth, browserLocalPersistence);
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    
    // Allow login even if email is not verified
    return { user: userCredential.user, error: null };
  } catch (error: unknown) {
    const err = error as { code?: string };
    if (err.code === "auth/invalid-credential" || err.code === "auth/wrong-password" || err.code === "auth/user-not-found") {
      return { error: "Incorrect email or password. Please try again." };
    }
    return { error: formatAuthError(error) };
  }
}

export async function handleGoogleSignIn(): Promise<AuthResult> {
  if (!auth) return { error: "Firebase is not configured." };
  const provider = new GoogleAuthProvider();
  try {
    await setPersistence(auth, browserLocalPersistence);
    const result = await signInWithPopup(auth, provider);
    return { user: result.user, error: null };
  } catch (error: unknown) {
    return { error: formatAuthError(error) };
  }
}

export async function handleSignOut(): Promise<{error: string | null}> {
    if (!auth) return { error: null };
    try {
        const uid = auth.currentUser?.uid;
        if (uid) {
            const { clearNocChatMessages } = await import("@/lib/noc-chat-storage");
            const { clearDashboardStash } = await import("@/lib/dashboard-stash");
            clearNocChatMessages(uid);
            clearDashboardStash(uid);
        } else {
            const { clearAllNocChatSessionCaches } = await import("@/lib/noc-chat-storage");
            const { clearAllDashboardSessionCaches } = await import("@/lib/dashboard-stash");
            clearAllNocChatSessionCaches();
            clearAllDashboardSessionCaches();
        }
        await firebaseSignOut(auth);
        return { error: null };
    } catch (error: unknown) {
        return { error: formatAuthError(error) };
    }
}

export async function handlePasswordReset(email: string): Promise<{error: string | null}> {
  if (!auth) return { error: "Firebase is not configured." };
  try {
    await sendPasswordResetEmail(auth, email);
    return { error: null };
  } catch (error: unknown) {
    return { error: formatAuthError(error) };
  }
}

export async function handleProfileUpdate(profileData: { displayName?: string; photoURL?: string }): Promise<{ error: string | null }> {
    if (!auth) return { error: "Firebase is not configured." };
    if (!auth.currentUser) {
        return { error: "You must be logged in to update your profile." };
    }
    try {
        await updateProfile(auth.currentUser, profileData);
        await auth.currentUser.getIdToken(true);
        return { error: null };
    } catch (error: unknown) {
        return { error: formatAuthError(error) };
    }
}

export async function resendVerificationEmail(): Promise<{ error?: string }> {
    if (!auth) return { error: "Firebase is not configured." };
    const user = auth.currentUser;
    if (!user) {
        return { error: "You are not logged in." };
    }
    if (user.emailVerified) {
        return { error: "Your email is already verified." };
    }
    try {
        await sendEmailVerification(user);
        return {};
    } catch (error: unknown) {
        return { error: formatAuthError(error) };
    }
}


export function initAuthListener(callback: (user: User | null) => void) {
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, (user) => {
    callback(user);
  });
}

/** Wait until Firebase Auth has a current user (e.g. after sign-in before client navigation). */
export function waitForFirebaseUser(timeoutMs = 8000): Promise<User | null> {
  const firebaseAuth = auth;
  if (!firebaseAuth) return Promise.resolve(null);
  if (firebaseAuth.currentUser) return Promise.resolve(firebaseAuth.currentUser);

  return new Promise((resolve) => {
    let settled = false;
    const finish = (user: User | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      unsub();
      resolve(user);
    };

    const timer = setTimeout(() => finish(firebaseAuth.currentUser), timeoutMs);
    const unsub = onAuthStateChanged(firebaseAuth, (user) => {
      if (user) finish(user);
    });
  });
}
