"use client";

import { useCallback, useEffect, useState } from "react";
import { readJsonStorage, writeJsonStorage } from "@/lib/data/fallback";

// Rascunho no aparelho: a resposta sobrevive a queda de internet e recarga até ser enviada.
export function useDraft<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  useEffect(() => { setValue((current) => readJsonStorage<T | null>(key, null) ?? current); }, [key]);
  const update = useCallback((next: T) => { setValue(next); writeJsonStorage(key, next); }, [key]);
  const clear = useCallback(() => { try { window.localStorage.removeItem(key); } catch { /* armazenamento bloqueado */ } }, [key]);
  return [value, update, clear] as const;
}
