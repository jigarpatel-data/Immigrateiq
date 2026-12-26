"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import type { OwpsNocLookupMatch } from "@/lib/owps-noc-lookup";
import {
  clearPrimaryOccupation,
  primaryOccupationFromNocMatch,
  readPrimaryOccupationCache,
  savePrimaryOccupation,
  subscribePrimaryOccupation,
  type PrimaryOccupation,
} from "@/lib/primary-occupation-storage";

export function usePrimaryOccupation() {
  const { user } = useAuth();
  const uid = user?.uid ?? "";

  const [primaryOccupation, setPrimaryOccupation] = useState<PrimaryOccupation | null>(
    () => (uid ? readPrimaryOccupationCache(uid) : null)
  );
  const [loading, setLoading] = useState<boolean>(() => {
    if (!uid) return false;
    return readPrimaryOccupationCache(uid) === null;
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!uid) {
      setPrimaryOccupation(null);
      setLoading(false);
      return;
    }

    const cached = readPrimaryOccupationCache(uid);
    if (cached) {
      setPrimaryOccupation(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }

    const unsub = subscribePrimaryOccupation(uid, (occ) => {
      setPrimaryOccupation(occ);
      setLoading(false);
    });

    return () => {
      unsub();
    };
  }, [uid]);

  const saveFromMatch = useCallback(
    async (match: OwpsNocLookupMatch): Promise<{ error: string | null }> => {
      if (!uid) return { error: "Please sign in to save your primary occupation." };
      setSaving(true);
      const next = primaryOccupationFromNocMatch(match);
      const res = await savePrimaryOccupation(uid, next);
      if (!res.error) {
        setPrimaryOccupation({ ...next, updatedAt: null });
      }
      setSaving(false);
      return res;
    },
    [uid]
  );

  const clear = useCallback(async (): Promise<{ error: string | null }> => {
    if (!uid) return { error: "Please sign in first." };
    setSaving(true);
    const res = await clearPrimaryOccupation(uid);
    if (!res.error) {
      setPrimaryOccupation(null);
    }
    setSaving(false);
    return res;
  }, [uid]);

  return {
    primaryOccupation,
    loading,
    saving,
    saveFromMatch,
    clear,
  };
}
