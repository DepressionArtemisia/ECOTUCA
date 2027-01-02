"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { prepareGoogle } from "@/lib/auth/google-identity";

/** Botão oficial do Google. Serve para entrar e para abrir a conta de aluno. `fallback` aparece enquanto ele carrega e se não vier. */
export function GoogleEntry({ fallback }: { fallback: ReactNode }) {
  const slot = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    void prepareGoogle().then((google) => {
      const parent = slot.current;
      if (!active || !google || !parent) return;
      google.renderButton(parent, {
        type: "standard", theme: document.documentElement.classList.contains("dark") ? "filled_black" : "outline", size: "large", text: "continue_with",
        shape: "rectangular", logo_alignment: "center", locale: "pt-BR", width: Math.min(400, Math.floor(parent.parentElement?.clientWidth ?? 320))
      });
      setReady(true);
    });
    return () => { active = false; };
  }, []);

  return <div className="min-h-[2.75rem]">
    <div ref={slot} className="google-slot" hidden={!ready} />
    {!ready && fallback}
  </div>;
}
