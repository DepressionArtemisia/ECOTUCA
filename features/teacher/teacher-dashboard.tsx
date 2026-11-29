"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth/auth-provider";
import { loadTeacherOverview, type TeacherOverview } from "@/lib/data/teacher-overview";
import { ArrowRight, ArrowUpRight, BookOpen, ClipboardCheck, UploadCloud, UsersRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { forumTopics, learningTracks, teacherEvaluations } from "@/lib/mock-data/ecotuca";

const shortcuts = [
  { title: "Turmas", description: "Veja o progresso e identifique quem precisa de apoio.", href: "/app/professor/turmas", icon: UsersRound },
  { title: "Conteúdos", description: "Prepare aulas, materiais e propostas de atividade.", href: "/app/professor/conteudos", icon: UploadCloud },
  { title: "Avaliações", description: "Leia as entregas e organize as devolutivas.", href: "/app/professor/avaliacoes", icon: ClipboardCheck }
];

export function TeacherDashboard() {
  const pending = teacherEvaluations.filter((item) => item.status === "pending").length;
  const { user } = useAuth();
  const live = user?.source === "supabase" && Boolean(user.id);
  const [overview, setOverview] = useState<TeacherOverview | null>(null);
  useEffect(() => {
    if (!live) return;
    let active = true;
    setOverview(null);
    void loadTeacherOverview().then((result) => { if (active) setOverview(result); });
    return () => { active = false; };
  }, [live, user?.id]);

  return (
    <div className="workspace-grid">
      <header className="workspace-intro">
        <div>
          <p className="section-label">Ensino</p>
          <h1 className="display-2 mt-2">Área do professor</h1>
          <p className="mt-3 max-w-[55ch] text-[var(--muted)]">Organize suas turmas, prepare materiais e acompanhe as entregas dos alunos.</p>
        </div>
        <Link href="/app/professor/avaliacoes" className={buttonVariants()}>Abrir avaliações <ArrowUpRight size={17} aria-hidden="true" /></Link>
      </header>

      <section className="grid gap-3 md:grid-cols-3" aria-label="Atalhos do professor">
        {shortcuts.map(({ title, description, href, icon: Icon }) => (
          <Link href={href} key={href} className="brand-card workspace-shortcut">
            <span className="workspace-icon"><Icon size={21} aria-hidden="true" /></span>
            <ArrowRight size={18} className="ml-auto" aria-hidden="true" />
            <h2>{title}</h2>
            <p>{description}</p>
          </Link>
        ))}
      </section>

      {live && <LiveTeacher overview={overview} />}

      {!live && <section className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,.85fr)]" aria-label="Acompanhamento pedagógico">
        <div className="brand-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-card-title">Progresso das trilhas</h2>
            <Badge>Dados de exemplo</Badge>
          </div>
          <ul className="mt-4 space-y-4">
            {learningTracks.map((track) => (
              <li key={track.id}>
                <div className="mb-2 flex justify-between gap-3 text-sm font-bold"><span>{track.title}</span><span>{track.progressPercent}%</span></div>
                <Progress value={track.progressPercent} label={track.title} />
              </li>
            ))}
          </ul>
        </div>
        <div className="brand-card p-5 sm:p-6">
          <h2 className="text-card-title">Acompanhe a turma</h2>
          <p className="mt-3 text-[var(--muted)]"><strong className="text-[var(--foreground)]">{pending}</strong> entregas pendentes no exemplo de avaliações.</p>
          <div className="mt-5 border-t border-[var(--border-soft)] pt-4">
            <p className="font-bold">Tópico recente da comunidade</p>
            <p className="mt-1 text-sm text-[var(--muted)]">{forumTopics[0].title}</p>
            <Link href="/app/professor/comunidade" className="inline-action mt-2 text-sm"><BookOpen size={16} aria-hidden="true" /> Abrir comunidade</Link>
          </div>
        </div>
      </section>}
    </div>
  );
}

function LiveTeacher({ overview }: { overview: TeacherOverview | null }) {
  if (!overview) return <div className="h-48 animate-pulse rounded-[var(--radius-card)] bg-[var(--surface-alt)]" role="status"><span className="sr-only">Carregando turmas…</span></div>;
  if (overview.state === "error") return <p role="alert" className="brand-card p-5 font-bold">{overview.message}</p>;
  if (overview.state === "not_configured") {
    return (
      <section className="brand-card p-6">
        <h2 className="text-xl font-bold">As turmas ainda não foram criadas na plataforma.</h2>
        <p className="mt-2 max-w-[60ch] text-[var(--muted)]">Quando a coordenação montar as turmas e vincular você, os alunos e as entregas para revisar aparecem aqui.</p>
      </section>
    );
  }
  return (
    <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="brand-card p-6" aria-labelledby="minhas-turmas">
        <h2 id="minhas-turmas" className="text-xl font-bold">Suas turmas</h2>
        {overview.cohorts.length ? (
          <ul className="mt-3 divide-y divide-[var(--border-soft)]">
            {overview.cohorts.map((cohort) => (
              <li key={cohort.id} className="flex flex-wrap items-baseline justify-between gap-2 py-3">
                <span className="font-bold">{cohort.name}</span>
                <span className="text-sm text-[var(--muted)]">{cohort.students} {cohort.students === 1 ? "aluno ativo" : "alunos ativos"}</span>
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-[var(--muted)]">Você ainda não está vinculado a uma turma. Fale com a coordenação.</p>}
      </section>
      <section className="brand-card p-6" aria-labelledby="para-revisar">
        <h2 id="para-revisar" className="text-xl font-bold">Entregas para revisar</h2>
        {overview.queue.length ? (
          <ul className="mt-3 divide-y divide-[var(--border-soft)]">
            {overview.queue.slice(0, 6).map((item) => (
              <li key={item.id} className="py-3">
                <p className="font-bold">{item.assignment}</p>
                <p className="text-sm text-[var(--muted)]">{item.student}, {item.cohort}, enviada em {new Date(item.submitted_at).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</p>
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-[var(--muted)]">Nenhuma entrega esperando devolutiva.</p>}
        <Link href="/app/professor/avaliacoes" className="text-link mt-3 inline-block text-sm">Abrir avaliações</Link>
      </section>
    </div>
  );
}
