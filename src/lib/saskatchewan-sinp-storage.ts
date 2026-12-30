/**
 * Firestore storage for Saskatchewan Immigrant Nominee Program (SINP)
 * International Skilled Worker 110-point scores.
 * Path: customers/{userId}/saskatchewanSinpScore/current
 */

import { db } from "@/lib/firebase";
import { notifyFirestoreListenerError } from "@/lib/firestore-listener-errors";
import {
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";
import type { Timestamp } from "firebase/firestore";
import type {
  SaskatchewanSinpInput,
  SaskatchewanSinpOutput,
} from "@/lib/saskatchewan-sinp";

export type SaskatchewanSinpScoreDocument = {
  input: SaskatchewanSinpInput;
  result: SaskatchewanSinpOutput;
  updatedAt: Timestamp | null;
  source?: string;
};

const DOC_ID_CURRENT = "current";

export async function saveSaskatchewanSinpScore(
  userId: string,
  input: SaskatchewanSinpInput,
  result: SaskatchewanSinpOutput
): Promise<{ error: string | null }> {
  if (!db) return { error: "Database not configured" };

  try {
    const docRef = doc(
      db,
      "customers",
      userId,
      "saskatchewanSinpScore",
      DOC_ID_CURRENT
    );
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
        : "Failed to save Saskatchewan SINP score";
    return { error: message };
  }
}

export async function getSaskatchewanSinpScoreOnce(
  userId: string
): Promise<SaskatchewanSinpScoreDocument | null> {
  if (!db || !userId) return null;

  try {
    const docRef = doc(
      db,
      "customers",
      userId,
      "saskatchewanSinpScore",
      DOC_ID_CURRENT
    );
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) return null;
    return snapshot.data() as SaskatchewanSinpScoreDocument;
  } catch {
    return null;
  }
}

export function subscribeSaskatchewanSinpScore(
  userId: string,
  callback: (data: SaskatchewanSinpScoreDocument | null) => void
): () => void {
  if (!db) {
    callback(null);
    return () => {};
  }

  const docRef = doc(
    db,
    "customers",
    userId,
    "saskatchewanSinpScore",
    DOC_ID_CURRENT
  );
  return onSnapshot(
    docRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        callback(null);
        return;
      }
      callback(snapshot.data() as SaskatchewanSinpScoreDocument);
    },
    (err) => {
      notifyFirestoreListenerError("subscribeSaskatchewanSinpScore", err);
      callback(null);
    }
  );
}
