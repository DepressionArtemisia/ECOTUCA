"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { EcoButton } from "@/components/brand/eco-button";

export const invites = {
  student: { path: "/cadastro", label: "Copiar link para alunos", text: "O aluno cria a conta na hora e entra sozinho em uma turma com vaga. Mande o link pelo WhatsApp ou mostre na escola." },
  teacher: { path: "/cadastro/professor", label: "Copiar link para professores", text: "O professor preenche a inscrição, você aprova em Aprovações e ele recebe o acesso por e-mail. Quem já tem conta pode virar professor na própria ficha." }
};

export function CopyInvite({ kind }: { kind: keyof typeof invites }) {
  const [state, setState] = useState<"idle" | "done" | "manual">("idle");
  const { path, label } = invites[kind];
  const link = () => `${window.location.origin}${path}`;
  async function copy() {
    try { await navigator.clipboard.writeText(link()); setState("done"); } catch { setState("manual"); }
  }
  return <div><EcoButton variant="outline" onClick={() => void copy()}>{state === "done" ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />} {state === "done" ? "Link copiado" : label}</EcoButton>
    <p role="status" className={state === "manual" ? "mt-2 text-sm [overflow-wrap:anywhere]" : "sr-only"}>{state === "manual" ? `Copie este endereço: ${link()}` : state === "done" ? "Link copiado" : ""}</p></div>;
}
