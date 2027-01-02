"use client";

import type { FormEvent } from "react";
import { EcoButton } from "@/components/brand/eco-button";
import { courseworkDate } from "@/features/coursework/coursework-state";
import { listPublishedAssignments, publishAssignment } from "@/lib/data/coursework";
import { ActionNote } from "./action-note";
import { useLive } from "./live";
import { useAction } from "./use-action";

export function ClassAssignments({ cohort, open }: { cohort: string; open: boolean }) {
  const all = useLive(["assignments"], listPublishedAssignments, 60);
  const { busy, note, run } = useAction();
  const list = all.data?.filter(({ cohort_id }) => cohort_id === cohort) ?? [];
  function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const text = (name: string) => String(fields.get(name) ?? "").trim();
    void run(() => publishAssignment(cohort, text("title"), text("instructions"), text("due")), "Atividade publicada. Ela já aparece para os alunos da turma.").then((saved) => { if (saved) form.reset(); });
  }
  return <section className="brand-card p-5"><h2 className="text-card-title">Atividades extras</h2>
    <p className="mt-1 text-sm text-[var(--muted)]">Tarefas só desta turma, além das que já vêm no curso.</p>
    {list.length > 0 && <ul className="mt-3 divide-y divide-[var(--border-soft)]">{list.map((item) => <li key={item.id} className="py-2 [overflow-wrap:anywhere]">{item.title}{item.due_at && <span className="block text-sm text-[var(--muted)]">Prazo {courseworkDate.format(new Date(item.due_at))}</span>}</li>)}</ul>}
    {open && <details className="mt-3"><summary className="inline-action cursor-pointer">Criar atividade</summary>
      <form method="post" onSubmit={publish} className="mt-2 space-y-3">
        <label className="block text-sm font-bold">Título<input name="title" required minLength={3} maxLength={160} className="field-control mt-1 w-full" /></label>
        <label className="block text-sm font-bold">Orientações<textarea name="instructions" required rows={4} maxLength={20000} className="field-control mt-1 w-full font-normal" /></label>
        <label className="block text-sm font-bold">Prazo (opcional)<input name="due" type="date" className="field-control mt-1 w-full" /></label>
        <EcoButton type="submit" disabled={busy}>{busy ? "Publicando…" : "Publicar atividade"}</EcoButton></form></details>}
    <ActionNote note={note} /></section>;
}
