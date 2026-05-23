
import { auth, db } from "./firebase";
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
  sendSignInLinkToEmail,
  isSignInWithEmailLink,
  signInWithEmailLink,
  getAdditionalUserInfo,
  updateProfile,
  type ActionCodeSettings,
  type User
} from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";

type AuthResult = {
  user?: User | null;
  error?: string | null;
};

export type EmailLinkPendingAuth = {
  email: string;
  mode: "signin" | "signup";
  displayName?: string;
  redirectTo?: "checkout" | "chatbot";
  plan?: "basic" | "premium";
  q?: string;
  createdAt: number;
};

export const EMAIL_LINK_PENDING_AUTH_KEY = "immigrateiq.emailLinkAuth";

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
    case "auth/invalid-action-code":
    case "auth/expired-action-code":
      return "This sign-in link is invalid or expired. Please request a new link.";
    case "auth/too-many-requests":
      return "Too many attempts. Wait a few minutes and try again.";
    case "auth/user-disabled":
      return "This account has been disabled.";
    default:
      return raw;
  }
}

function storageAvailable(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function savePendingEmailLinkAuth(pending: EmailLinkPendingAuth) {
  if (!storageAvailable()) return;
  window.localStorage.setItem(EMAIL_LINK_PENDING_AUTH_KEY, JSON.stringify(pending));
}

export function readPendingEmailLinkAuth(): EmailLinkPendingAuth | null {
  if (!storageAvailable()) return null;
  const raw = window.localStorage.getItem(EMAIL_LINK_PENDING_AUTH_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<EmailLinkPendingAuth>;
    if (typeof parsed.email !== "string" || typeof parsed.mode !== "string") return null;
    if (parsed.mode !== "signin" && parsed.mode !== "signup") return null;
    return {
      email: parsed.email,
      mode: parsed.mode,
      displayName: typeof parsed.displayName === "string" ? parsed.displayName : undefined,
      redirectTo: parsed.redirectTo === "checkout" || parsed.redirectTo === "chatbot" ? parsed.redirectTo : undefined,
      plan: parsed.plan === "basic" || parsed.plan === "premium" ? parsed.plan : undefined,
      q: typeof parsed.q === "string" ? parsed.q : undefined,
      createdAt: typeof parsed.createdAt === "number" ? parsed.createdAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function clearPendingEmailLinkAuth() {
  if (!storageAvailable()) return;
  window.localStorage.removeItem(EMAIL_LINK_PENDING_AUTH_KEY);
}

function buildEmailLinkContinueUrl(pending: EmailLinkPendingAuth): string {
  const url = new URL("/auth/email-link", window.location.origin);
  url.searchParams.set("auth_mode", pending.mode);
  if (pending.redirectTo) url.searchParams.set("redirect_to", pending.redirectTo);
  if (pending.plan) url.searchParams.set("plan", pending.plan);
  if (pending.q) url.searchParams.set("q", pending.q);
  return url.toString();
}

export async function sendEmailSignInLink(
  pending: Omit<EmailLinkPendingAuth, "createdAt">
): Promise<{ error: string | null }> {
  if (!auth) return { error: "Firebase is not configured." };
  if (typeof window === "undefined") return { error: "Email link sign-in is only available in the browser." };

  const nextPending: EmailLinkPendingAuth = {
    ...pending,
    email: pending.email.trim(),
    displayName: pending.displayName?.trim(),
    createdAt: Date.now(),
  };
  const actionCodeSettings: ActionCodeSettings = {
    url: buildEmailLinkContinueUrl(nextPending),
    handleCodeInApp: true,
  };

  try {
    await setPersistence(auth, browserLocalPersistence);
    await sendSignInLinkToEmail(auth, nextPending.email, actionCodeSettings);
    savePendingEmailLinkAuth(nextPending);
    return { error: null };
  } catch (error: unknown) {
    return { error: formatAuthError(error) };
  }
}

export function isEmailSignInLink(link: string): boolean {
  if (!auth) return false;
  return isSignInWithEmailLink(auth, link);
}

export async function completeEmailLinkSignIn(
  email: string,
  link: string
): Promise<{ user?: User | null; isNewUser?: boolean; error?: string | null }> {
  if (!auth) return { error: "Firebase is not configured." };
  try {
    await setPersistence(auth, browserLocalPersistence);
    const result = await signInWithEmailLink(auth, email.trim(), link);
    const additionalUserInfo = getAdditionalUserInfo(result);
    return { user: result.user, isNewUser: additionalUserInfo?.isNewUser ?? false, error: null };
  } catch (error: unknown) {
    return { error: formatAuthError(error) };
  }
}

export async function handleSignUp(email: string, password: string, displayName?: string): Promise<AuthResult> {
  if (!auth) return { error: "Firebase is not configured." };
  try {
    await setPersistence(auth, browserLocalPersistence);
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const name = displayName?.trim();
    if (name) {
      await updateProfile(userCredential.user, { displayName: name });
      if (db) {
        try {
          await setDoc(
            doc(db, "customers", userCredential.user.uid),
            {
              displayName: name,
              email: userCredential.user.email ?? email,
              emailVerified: userCredential.user.emailVerified,
            },
            { merge: true }
          );
        } catch (err) {
          console.warn("[handleSignUp] customers/{uid} name write failed:", err);
        }
      }
    }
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
        const name = profileData.displayName?.trim();
        if (name && db) {
            await setDoc(
                doc(db, "customers", auth.currentUser.uid),
                { name },
                { merge: true }
            );
        }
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
