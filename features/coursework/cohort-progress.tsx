"use client";

import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { listCohortProgress } from "@/lib/data/course";
import { CourseworkState, courseworkDate } from "./coursework-state";

export function CohortProgress({ cohort }: { cohort: string }) {
  const progress = useQuery({ queryKey: ["cohort-progress", cohort], queryFn: () => listCohortProgress(cohort) });
  if (!progress.isSuccess) return <CourseworkState pending={!progress.isError} retry={() => void progress.refetch()} />;
  if (!progress.data.length) return null;
  return <div className="mt-4">
    <h3 className="font-bold">Progresso dos alunos</h3>
    <ul className="mt-2 divide-y divide-[var(--border-soft)]">{progress.data.map((item) => <li key={item.student_id} className="grid gap-x-5 gap-y-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,14rem)] sm:items-center">
      <div className="min-w-0">
        <p className="font-bold [overflow-wrap:anywhere]">{item.student}</p>
        <p className="text-sm text-[var(--muted)]">{[item.last_activity ? `Última atividade em ${courseworkDate.format(new Date(item.last_activity))}` : "Ainda não começou",
          item.exam_score !== null && `média nas provas ${Number(item.exam_score)}%`].filter(Boolean).join(", ")}</p>
        <div className="mt-1 flex flex-wrap gap-2">{item.awaiting > 0 && <Badge tone="blue">{item.awaiting} para avaliar</Badge>}{item.certificate && <Badge tone="mint">Certificado emitido</Badge>}</div>
      </div>
      {item.total > 0 && <div><Progress value={item.completed / item.total * 100} label={`Progresso de ${item.student}`} /><p className="mt-1 text-sm">{item.completed} de {item.total} etapas</p></div>}
    </li>)}</ul>
  </div>;
}
