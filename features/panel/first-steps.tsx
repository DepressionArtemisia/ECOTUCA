"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { listPublishedTracks, type AdminPanel } from "@/lib/data/panels";
import { CopyInvite, invites } from "./invite";

// Some sozinho quando a plataforma tem curso, professor e aluno.
export function FirstSteps({ data }: { data: AdminPanel }) {
  const { totals, queue } = data;
  const ready = totals.teachers > 0 && totals.students > 0;
  const tracks = useQuery({ queryKey: ["panel", "published"], enabled: !ready || totals.classes === 0, queryFn: listPublishedTracks, refetchInterval: 20000 });
  const course = (tracks.data?.length ?? 0) > 0;
  if ((ready && totals.classes > 0) || !tracks.data) return null;
  const steps = [
    { done: course, title: "Publique o curso", text: "Importe o pacote do curso, confira as etapas e publique. Sem curso publicado, nenhum aluno entra em turma.",
      action: <Link href="/app/admin/trilhas" className={buttonVariants()}>Abrir trilhas</Link> },
    { done: totals.teachers > 0, title: "Tenha um professor", text: invites.teacher.text,
      action: queue.approvals > 0 ? <Link href="/app/admin/aprovacoes" className={buttonVariants()}>Ver inscrições</Link> : <CopyInvite kind="teacher" /> },
    { done: totals.students > 0, title: "Chame os alunos", text: invites.student.text, action: <CopyInvite kind="student" /> }
  ];
  if (steps.every(({ done }) => done)) return null;
  return <section aria-labelledby="comeco"><h2 id="comeco" className="text-section-title">Para começar</h2>
    <ol className="start-steps">{steps.map(({ done, title, text, action }, index) => <li key={title} data-done={done || undefined}>
      <b className="todo-number" aria-hidden="true">{done ? <Check size={22} strokeWidth={3} /> : index + 1}</b>
      <div className="min-w-0"><h3>{title}{done && <span className="sr-only"> (feito)</span>}</h3>{!done && <p>{text}</p>}</div>{!done && <div className="start-action">{action}</div>}</li>)}</ol></section>;
}
