/**
 * Firestore storage for Manitoba PNP Expression of Interest (EOI) ranking scores.
 * Path: customers/{userId}/manitobaEoiScore/current
 */

import { db } from "@/lib/firebase";
import { notifyFirestoreListenerError } from "@/lib/firestore-listener-errors";
import { doc, getDoc, setDoc, onSnapshot, serverTimestamp } from "firebase/firestore";
import type { Timestamp } from "firebase/firestore";
import type {
  ManitobaEoiInput,
  ManitobaEoiOutput,
} from "@/lib/manitoba-eoi";

export type ManitobaEoiScoreDocument = {
  input: ManitobaEoiInput;
  result: ManitobaEoiOutput;
  updatedAt: Timestamp | null;
  source?: string;
};

const DOC_ID_CURRENT = "current";

export async function saveManitobaEoiScore(
  userId: string,
  input: ManitobaEoiInput,
  result: ManitobaEoiOutput
): Promise<{ error: string | null }> {
  if (!db) return { error: "Database not configured" };

  try {
    const docRef = doc(db, "customers", userId, "manitobaEoiScore", DOC_ID_CURRENT);
    await setDoc(docRef, {
      input,
      result,
      updatedAt: serverTimestamp(),
      source: "classic_form",
    });
    return { error: null };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to save Manitoba EOI score";
    return { error: message };
  }
}

export async function getManitobaEoiScoreOnce(
  userId: string
): Promise<ManitobaEoiScoreDocument | null> {
  if (!db || !userId) return null;

  try {
    const docRef = doc(db, "customers", userId, "manitobaEoiScore", DOC_ID_CURRENT);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) return null;
    return snapshot.data() as ManitobaEoiScoreDocument;
  } catch {
    return null;
  }
}

export function subscribeManitobaEoiScore(
  userId: string,
  callback: (data: ManitobaEoiScoreDocument | null) => void
): () => void {
  if (!db) {
    callback(null);
    return () => {};
  }

  const docRef = doc(db, "customers", userId, "manitobaEoiScore", DOC_ID_CURRENT);
  return onSnapshot(
    docRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        callback(null);
        return;
      }
      callback(snapshot.data() as ManitobaEoiScoreDocument);
    },
    (err) => {
      notifyFirestoreListenerError("subscribeManitobaEoiScore", err);
      callback(null);
    }
  );
}
