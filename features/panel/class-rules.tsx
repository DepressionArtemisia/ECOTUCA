"use client";

import { useQuery } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { EcoButton } from "@/components/brand/eco-button";
import { listPublishedTracks, loadClassRules, saveClassRules } from "@/lib/data/panels";
import { ActionNote } from "./action-note";
import { count } from "./format";
import { PanelState } from "./live";
import { useAction } from "./use-action";
import "./panel.css";

export function ClassRulesPage() {
  const query = useQuery({ queryKey: ["panel", "rules"], queryFn: async () => { const [rules, tracks] = await Promise.all([loadClassRules(), listPublishedTracks()]); return { rules, tracks }; } });
  const { busy, note, run } = useAction();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    void run(() => saveClassRules({ auto: fields.get("auto") === "on", capacity: Number(fields.get("capacity")), track_id: String(fields.get("track")) || null }),
      (placed) => placed ? `Regras salvas. ${count(placed, "aluno que esperava entrou", "alunos que esperavam entraram")} em uma turma.` : "Regras salvas.");
  }
  const published = query.data?.tracks.filter(({ status }) => status === "published") ?? [];
  return <div className="workspace-grid max-w-3xl">
    <header className="workspace-intro"><div><h1 className="display-2">Entrada de alunos</h1><p className="mt-2 max-w-[60ch] text-[var(--muted)]">Estas regras valem para todo aluno novo. O limite e o professor de uma turma que já existe mudam na página dela.</p></div></header>
    {!query.data ? <PanelState query={query} /> : <form key={JSON.stringify(query.data.rules)} method="post" onSubmit={submit} className="brand-card space-y-5 p-5 sm:p-6">
      <label className="flex min-h-11 items-start gap-3"><input name="auto" type="checkbox" defaultChecked={query.data.rules.auto} className="mt-1 h-5 w-5 shrink-0 accent-[#335595]" /><span><b>Colocar alunos novos em uma turma automaticamente</b><small className="block text-sm text-[var(--muted)]">Desligado, o aluno aparece em Pessoas, no grupo Sem turma, até você escolher.</small></span></label>
      <label className="block font-bold">Limite de alunos das turmas novas<input name="capacity" type="number" required min={1} max={500} defaultValue={query.data.rules.capacity} className="field-control mt-1 block w-32" /></label>
      <label className="block font-bold">Curso que o aluno novo recebe<select name="track" defaultValue={query.data.rules.track_id ?? ""} className="field-control mt-1 w-full"><option value="">Primeiro curso publicado com certificado</option>{published.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}</select></label>
      <div><b>Como a turma é escolhida</b><ol className="mt-2 list-decimal space-y-1 pl-5"><li>O aluno entra na turma mais antiga que tem vaga e professor.</li><li>Com todas cheias, outra turma abre com o professor que acompanha menos alunos.</li><li>Sem professor disponível, o aluno já estuda e as dúvidas vão para a coordenação. O próximo professor aprovado assume a turma.</li></ol></div>
      <EcoButton type="submit" disabled={busy}>{busy ? "Salvando…" : "Salvar regras"}</EcoButton><ActionNote note={note} /></form>}
  </div>;
}
