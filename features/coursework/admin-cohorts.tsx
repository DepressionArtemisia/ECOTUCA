"use client";

import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { EcoButton } from "@/components/brand/eco-button";
import { useAuth } from "@/features/auth/auth-provider";
import { addCohortMember, createCohort, listCohortOptions, listCohorts } from "@/lib/data/coursework";
import { CohortProgress } from "./cohort-progress";
import { CourseworkState } from "./coursework-state";

export function AdminCohorts() {
  const { user } = useAuth();
  const [waiting, setWaiting] = useState<"create" | "member" | null>(null);
  const [notice, setNotice] = useState<{ text: string; failed?: boolean } | null>(null);
  const query = useQuery({
    queryKey: ["admin-cohorts", user?.id],
    queryFn: async () => {
      const [cohorts, options] = await Promise.all([listCohorts(), listCohortOptions()]);
      return { cohorts, ...options };
    }
  });

  async function save(event: FormEvent<HTMLFormElement>, action: "create" | "member") {
    event.preventDefault();
    if (waiting) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const name = String(fields.get("name") ?? "").trim();
    if (action === "create" && name.length < 3) {
      setNotice({ failed: true, text: "O nome da turma precisa ter pelo menos três caracteres." });
      return;
    }
    setWaiting(action);
    setNotice(null);
    try {
      if (action === "create") await createCohort(name, String(fields.get("track") ?? ""));
      else await addCohortMember(String(fields.get("cohort")), String(fields.get("profile")));
      form.reset();
      setNotice({ text: action === "create" ? "Turma criada." : "Integrante vinculado à turma." });
      void query.refetch();
    } catch {
      setNotice({ failed: true, text: "Não foi possível salvar. Confira os dados e tente novamente." });
    } finally {
      setWaiting(null);
    }
  }

  const live = query.data?.cohorts.filter(({ status }) => status === "active" || status === "planned") ?? [];
  return <section className="mx-auto max-w-6xl space-y-4">
    <header className="workspace-intro"><div>
      <h1 className="text-display-lg">Turmas</h1>
      <p className="mt-3 text-[var(--muted)]">Crie turmas e vincule os perfis aprovados. Ao escolher uma trilha, os alunos vinculados ganham acesso à formação.</p>
    </div></header>
    {notice && <p className="brand-card p-4 text-sm font-bold" role={notice.failed ? "alert" : "status"}>{notice.text}</p>}
    {!query.isSuccess ? <CourseworkState pending={!query.isError} retry={() => void query.refetch()} /> : <>
      <div className="grid gap-4 lg:grid-cols-2">
        <form method="post" onSubmit={(event) => void save(event, "create")} className="brand-card min-w-0 space-y-3 p-5">
          <h2 className="text-card-title">Criar turma</h2>
          <label className="block text-sm font-bold">Nome da turma
            <input name="name" minLength={3} maxLength={120} required className="field-control mt-2 w-full" />
          </label>
          <label className="block text-sm font-bold">Trilha publicada (opcional)
            <select name="track" className="field-control mt-2 w-full">
              <option value="">Sem trilha vinculada</option>
              {query.data.tracks.map((track) => <option value={track.id} key={track.id}>{track.title}</option>)}
            </select>
          </label>
          <EcoButton type="submit" disabled={waiting !== null}>{waiting === "create" ? "Criando…" : "Criar turma"}</EcoButton>
        </form>
        <form method="post" onSubmit={(event) => void save(event, "member")} className="brand-card min-w-0 space-y-3 p-5">
          <h2 className="text-card-title">Vincular integrante</h2>
          {live.length && query.data.profiles.length ? <>
            <label className="block text-sm font-bold">Turma
              <select name="cohort" required className="field-control mt-2 w-full">
                {live.map((cohort) => <option value={cohort.id} key={cohort.id}>{cohort.name}</option>)}
              </select>
            </label>
            <label className="block text-sm font-bold">Perfil aprovado
              <select name="profile" required className="field-control mt-2 w-full">
                <option value="">Selecione uma pessoa</option>
                {query.data.profiles.map((profile) => <option value={profile.id} key={profile.id}>{profile.full_name} · {profile.role === "student" ? "Aluno" : "Professor"}</option>)}
              </select>
            </label>
            <EcoButton type="submit" disabled={waiting !== null}>{waiting === "member" ? "Vinculando…" : "Vincular integrante"}</EcoButton>
          </> : <p className="text-[var(--muted)]">Crie uma turma e aprove pelo menos um perfil de aluno ou professor para começar.</p>}
        </form>
      </div>
      <section className="brand-card p-5">
        <h2 className="text-card-title">Turmas cadastradas</h2>
        {query.data.cohorts.length ? <ul className="mt-3 divide-y divide-[var(--border-soft)]">
          {query.data.cohorts.map((cohort) => <li className="py-3" key={cohort.id}>
            <p className="font-bold [overflow-wrap:anywhere]">{cohort.name}</p>
            <p className="text-sm text-[var(--muted)]">{cohort.students} {cohort.students === 1 ? "aluno ativo" : "alunos ativos"} · {cohort.teachers} {cohort.teachers === 1 ? "professor" : "professores"}</p>
            {cohort.students > 0 && <details><summary className="inline-action cursor-pointer text-sm">Ver progresso</summary><CohortProgress cohort={cohort.id} /></details>}
          </li>)}
        </ul> : <p className="mt-3 text-[var(--muted)]">Nenhuma turma cadastrada.</p>}
      </section>
    </>}
  </section>;
}
