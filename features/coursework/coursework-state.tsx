"use client";

import { EcoButton } from "@/components/brand/eco-button";

export function CourseworkState({ pending, retry }: { pending: boolean; retry: () => void }) {
  if (pending) return <p role="status" className="brand-card p-5">Carregando informações…</p>;
  return <div className="brand-card p-5">
    <p role="alert">Não foi possível carregar estas informações.</p>
    <EcoButton type="button" variant="outline" className="mt-3" onClick={retry}>Tentar novamente</EcoButton>
  </div>;
}

export const courseworkDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });
