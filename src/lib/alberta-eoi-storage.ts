/**
 * Firestore storage for Alberta Advantage Immigration Program (AAIP)
 * Worker Expression of Interest (EOI) 100-point scores.
 * Path: customers/{userId}/albertaEoiScore/current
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
import type { AlbertaEoiInput, AlbertaEoiOutput } from "@/lib/alberta-eoi";

export type AlbertaEoiScoreDocument = {
  input: AlbertaEoiInput;
  result: AlbertaEoiOutput;
  updatedAt: Timestamp | null;
  source?: string;
};

const DOC_ID_CURRENT = "current";

export async function saveAlbertaEoiScore(
  userId: string,
  input: AlbertaEoiInput,
  result: AlbertaEoiOutput
): Promise<{ error: string | null }> {
  if (!db) return { error: "Database not configured" };

  try {
    const docRef = doc(db, "customers", userId, "albertaEoiScore", DOC_ID_CURRENT);
    await setDoc(docRef, {
      input,
      result,
      updatedAt: serverTimestamp(),
      source: "classic_form",
    });
    return { error: null };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to save Alberta EOI score";
    return { error: message };
  }
}

export async function getAlbertaEoiScoreOnce(
  userId: string
): Promise<AlbertaEoiScoreDocument | null> {
  if (!db || !userId) return null;

  try {
    const docRef = doc(db, "customers", userId, "albertaEoiScore", DOC_ID_CURRENT);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) return null;
    return snapshot.data() as AlbertaEoiScoreDocument;
  } catch {
    return null;
  }
}

export function subscribeAlbertaEoiScore(
  userId: string,
  callback: (data: AlbertaEoiScoreDocument | null) => void
): () => void {
  if (!db) {
    callback(null);
    return () => {};
  }

  const docRef = doc(db, "customers", userId, "albertaEoiScore", DOC_ID_CURRENT);
  return onSnapshot(
    docRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        callback(null);
        return;
      }
      callback(snapshot.data() as AlbertaEoiScoreDocument);
    },
    (err) => {
      notifyFirestoreListenerError("subscribeAlbertaEoiScore", err);
      callback(null);
    }
  );
}
