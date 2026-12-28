/**
 * Firestore storage for BC PNP Entrepreneur Immigration – Base stream registration scores.
 * Path: customers/{userId}/bcEntrepreneurBaseScore/current
 */

import { db } from "@/lib/firebase";
import { notifyFirestoreListenerError } from "@/lib/firestore-listener-errors";
import { doc, getDoc, setDoc, onSnapshot, serverTimestamp } from "firebase/firestore";
import type { Timestamp } from "firebase/firestore";
import type {
  BcEntrepreneurBaseInput,
  BcEntrepreneurBaseOutput,
} from "@/lib/bc-entrepreneur-base";

export type BcEntrepreneurBaseScoreDocument = {
  input: BcEntrepreneurBaseInput;
  result: BcEntrepreneurBaseOutput;
  updatedAt: Timestamp | null;
  source?: string;
};

const DOC_ID_CURRENT = "current";

export async function saveBcEntrepreneurBaseScore(
  userId: string,
  input: BcEntrepreneurBaseInput,
  result: BcEntrepreneurBaseOutput
): Promise<{ error: string | null }> {
  if (!db) return { error: "Database not configured" };

  try {
    const docRef = doc(db, "customers", userId, "bcEntrepreneurBaseScore", DOC_ID_CURRENT);
    await setDoc(docRef, {
      input,
      result,
      updatedAt: serverTimestamp(),
      source: "classic_form",
    });
    return { error: null };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Failed to save BC Entrepreneur Immigration – Base score";
    return { error: message };
  }
}

export async function getBcEntrepreneurBaseScoreOnce(
  userId: string
): Promise<BcEntrepreneurBaseScoreDocument | null> {
  if (!db || !userId) return null;

  try {
    const docRef = doc(db, "customers", userId, "bcEntrepreneurBaseScore", DOC_ID_CURRENT);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) return null;
    return snapshot.data() as BcEntrepreneurBaseScoreDocument;
  } catch {
    return null;
  }
}

export function subscribeBcEntrepreneurBaseScore(
  userId: string,
  callback: (data: BcEntrepreneurBaseScoreDocument | null) => void
): () => void {
  if (!db) {
    callback(null);
    return () => {};
  }

  const docRef = doc(db, "customers", userId, "bcEntrepreneurBaseScore", DOC_ID_CURRENT);
  return onSnapshot(
    docRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        callback(null);
        return;
      }
      callback(snapshot.data() as BcEntrepreneurBaseScoreDocument);
    },
    (err) => {
      notifyFirestoreListenerError("subscribeBcEntrepreneurBaseScore", err);
      callback(null);
    }
  );
}
