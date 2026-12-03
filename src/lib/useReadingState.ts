"use client";

import { useCallback, useEffect, useState } from "react";

const READ_STORAGE_KEY = "hkqs_radar_read_ids_v1";
const SAVED_STORAGE_KEY = "hkqs_radar_saved_ids_v1";
const SYNC_EVENT = "hkqs:reading-state-changed";

function loadIdSet(key: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((v): v is string => typeof v === "string"));
    }
  } catch {
    // Ignore corrupted storage
  }
  return new Set();
}

function saveIdSet(key: string, set: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(Array.from(set)));
    window.dispatchEvent(new CustomEvent(SYNC_EVENT));
  } catch {
    // Ignore quota/privacy mode errors
  }
}

export function markUpdateAsRead(id: string) {
  if (!id || typeof window === "undefined") return;
  const current = loadIdSet(READ_STORAGE_KEY);
  if (current.has(id)) return;
  current.add(id);
  saveIdSet(READ_STORAGE_KEY, current);
}

export function useReadingState() {
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set());
  const [savedIds, setSavedIds] = useState<Set<string>>(() => new Set());
  const [hydrated, setHydrated] = useState(false);

  const syncFromStorage = useCallback(() => {
    setReadIds(loadIdSet(READ_STORAGE_KEY));
    setSavedIds(loadIdSet(SAVED_STORAGE_KEY));
    setHydrated(true);
  }, []);

  useEffect(() => {
    syncFromStorage();
    const onCustomSync = () => syncFromStorage();
    const onStorage = (e: StorageEvent) => {
      if (e.key === READ_STORAGE_KEY || e.key === SAVED_STORAGE_KEY) {
        syncFromStorage();
      }
    };
    window.addEventListener(SYNC_EVENT, onCustomSync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(SYNC_EVENT, onCustomSync);
      window.removeEventListener("storage", onStorage);
    };
  }, [syncFromStorage]);

  const markAsRead = useCallback((id: string) => {
    if (!id) return;
    setReadIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      saveIdSet(READ_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const toggleSaved = useCallback((id: string) => {
    if (!id) return;
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      saveIdSet(SAVED_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const clearReadHistory = useCallback(() => {
    const empty = new Set<string>();
    setReadIds(empty);
    saveIdSet(READ_STORAGE_KEY, empty);
  }, []);

  return {
    readIds,
    savedIds,
    hydrated,
    markAsRead,
    toggleSaved,
    clearReadHistory,
  };
}
