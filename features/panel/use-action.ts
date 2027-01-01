"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { errorText } from "@/lib/data/course";

export type ActionNote = { text: string; failed?: boolean };

// Executa uma mudança, mostra o resultado e atualiza todos os painéis abertos.
export function useAction() {
  const cache = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<ActionNote | null>(null);
  async function run<T>(action: () => Promise<T>, success: string | ((result: T) => string)) {
    if (busy) return false;
    setBusy(true);
    setNote(null);
    try {
      const result = await action();
      setNote({ text: typeof success === "string" ? success : success(result) });
      await cache.invalidateQueries({ queryKey: ["panel"] });
      return true;
    } catch (error) {
      setNote({ failed: true, text: errorText(error) });
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, note, run, setNote };
}
