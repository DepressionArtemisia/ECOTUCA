"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Casa } from "@/components/brand/casa";
import { useAuth } from "@/features/auth/auth-provider";
import { openingEvent } from "@/lib/auth/google-client-id";
import { readGoogleProfile } from "@/lib/auth/google-profile";

// Em /cadastro a pessoa ainda escolhe entre estudar e ensinar, por isso a sugestão não aparece lá.
const pages = new Set(["/", "/entrar", "/login"]);

// Sugestão do Google para continuar com a conta já aberta no navegador. Se ele não responder, a página segue igual.
export function GoogleOneTap() {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const [opening, setOpening] = useState(false);
  const eligible = pages.has(pathname) && !loading && !user;

  useEffect(() => {
    const listen = (event: Event) => setOpening((event as CustomEvent<boolean>).detail);
    window.addEventListener(openingEvent, listen);
    return () => window.removeEventListener(openingEvent, listen);
  }, []);

  useEffect(() => {
    if (!eligible) return;
    // Retorno do botão do Google em andamento, ou recusado agora há pouco.
    const query = new URLSearchParams(window.location.search);
    if (query.has("code") || query.has("error") || query.has("aviso")) return;
    // Conta já escolhida nesta aba e ainda sem acesso: não insiste.
    if (readGoogleProfile()) return;
    let active = true;
    let google: { prompt: () => void; cancel: () => void } | null = null;
    // Espera a página ficar parada, para o recurso do Google não disputar com o carregamento.
    const start = () => void import("@/lib/auth/google-identity").then((module) => module.prepareGoogle()).then((ready) => { google = ready; if (active) ready?.prompt(); });
    const timer = setTimeout(start, 1200);
    return () => {
      active = false;
      clearTimeout(timer);
      google?.cancel();
    };
  }, [eligible]);

  if (!opening) return null;
  return (
    <div className="opening-screen" role="status">
      <div className="opening-houses" aria-hidden="true">
        {(["coral", "yellow", "mint"] as const).map((tone, index) => <Casa key={tone} tone={tone} shape={index} lit className="w-20 sm:w-24" />)}
      </div>
      <p className="display-3">Abrindo a sua porta…</p>
    </div>
  );
}
