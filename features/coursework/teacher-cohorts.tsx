"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { EcoButton } from "@/components/brand/eco-button";
import { useAuth } from "@/features/auth/auth-provider";
import { listCohorts, listPublishedAssignments, publishAssignment } from "@/lib/data/coursework";
import { CohortProgress } from "./cohort-progress";
import { CourseworkState, courseworkDate } from "./coursework-state";

export function TeacherCohorts() {
  const { user } = useAuth();
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState(false);
  const [saving, setSaving] = useState(false);
  const data = useQuery({
    queryKey: ["teacher-cohorts", user?.id],
    queryFn: async () => {
      const [cohorts, assignments] = await Promise.all([listCohorts(), listPublishedAssignments()]);
      return { cohorts, assignments };
    }
  });
  const active = data.data?.cohorts.filter((cohort) => cohort.status === "active") ?? [];

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const cohort = String(fields.get("cohort"));
    const title = String(fields.get("title")).trim();
    const instructions = String(fields.get("instructions")).trim();
    const due = String(fields.get("due"));
    if (title.length < 3 || !instructions) {
      setFailure(true);
      setMessage("Informe o título e as orientações da atividade.");
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      await publishAssignment(cohort, title, instructions, due);
      form.reset();
      setFailure(false);
      setMessage("Atividade publicada. Ela já aparece para os alunos da turma.");
      void data.refetch();
    } catch {
      setFailure(true);
      setMessage("Não foi possível publicar a atividade. Confira a turma e os dados e tente novamente.");
    } finally {
      setSaving(false);
    }
  }

  return <section className="mx-auto max-w-5xl space-y-4">
    <header className="workspace-intro">
      <div><h1 className="text-display-lg">Turmas e atividades</h1><p className="mt-3 text-[var(--muted)]">Consulte as turmas vinculadas ao seu perfil e publique atividades para os alunos.</p></div>
      <Link href="/app/professor/avaliacoes" className="inline-action">Abrir avaliações</Link>
    </header>
    {!data.isSuccess ? <CourseworkState pending={!data.isError} retry={() => void data.refetch()} /> :
      data.data.cohorts.length ? data.data.cohorts.map((cohort) => {
        const assignments = data.data.assignments.filter((row) => row.cohort_id === cohort.id);
        return <article key={cohort.id} className="brand-card p-5 sm:p-6">
          <h2 className="text-card-title [overflow-wrap:anywhere]">{cohort.name}</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">{cohort.students} {cohort.students === 1 ? "aluno ativo" : "alunos ativos"}</p>
          <CohortProgress cohort={cohort.id} />
          <h3 className="mt-4 font-bold">Atividades da turma</h3>
          {assignments.length ? <ul className="mt-2 space-y-2">{assignments.map((item) => <li key={item.id} className="[overflow-wrap:anywhere]">
            {item.title}{item.due_at && <span className="ml-2 text-sm text-[var(--muted)]">Prazo {courseworkDate.format(new Date(item.due_at))}</span>}
          </li>)}</ul> : <p className="mt-2 text-sm">Nenhuma atividade publicada.</p>}
        </article>;
      }) : <p className="brand-card p-5">Você ainda não está vinculado a uma turma. Fale com a coordenação.</p>}
    {active.length > 0 && <form method="post" onSubmit={publish} className="brand-card space-y-4 p-5 sm:p-6">
      <h2 className="text-card-title">Nova atividade</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block min-w-0 text-sm font-bold">Turma
          <select name="cohort" required className="field-control mt-2 w-full">
            {active.map((cohort) => <option value={cohort.id} key={cohort.id}>{cohort.name}</option>)}
          </select>
        </label>
        <label className="block min-w-0 text-sm font-bold">Prazo (opcional)
          <input name="due" type="date" className="field-control mt-2 w-full" />
        </label>
      </div>
      <label className="block text-sm font-bold">Título
        <input name="title" minLength={3} maxLength={160} required className="field-control mt-2 w-full" />
      </label>
      <label className="block text-sm font-bold">Orientações para a atividade
        <textarea name="instructions" rows={4} maxLength={20000} required className="field-control mt-2 w-full" />
      </label>
      <EcoButton type="submit" disabled={saving}>{saving ? "Publicando…" : "Publicar atividade"}</EcoButton>
      {message && <p role={failure ? "alert" : "status"} className="text-sm font-bold">{message}</p>}
    </form>}
  </section>;
}
