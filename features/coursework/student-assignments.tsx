"use client";

import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { EmptyHouse } from "@/components/brand/empty-house";
import { Badge } from "@/components/ui/badge";
import { EcoButton } from "@/components/brand/eco-button";
import { useAuth } from "@/features/auth/auth-provider";
import { listStudentAssignments, sendAssignment, type StudentAssignment } from "@/lib/data/coursework";
import { CourseworkState, courseworkDate } from "./coursework-state";

const deliveryLabels = {
  submitted: { label: "Enviada", tone: "blue" },
  changes_requested: { label: "Revisão solicitada", tone: "coral" },
  approved: { label: "Aprovada", tone: "mint" }
} as const;

export function StudentAssignments() {
  const { user } = useAuth();
  const userId = user?.id;
  const assignments = useQuery({
    queryKey: ["student-assignments", userId], enabled: !!userId,
    queryFn: () => listStudentAssignments(userId!)
  });
  return <section className="mx-auto max-w-5xl space-y-4">
    <header className="workspace-intro">
      <div>
        <h1 className="text-display-lg">Tarefas da turma</h1>
      </div>
    </header>
    {!assignments.isSuccess ? <CourseworkState pending={!assignments.isError} retry={() => void assignments.refetch()} />
      : assignments.data.length ? assignments.data.map((item) => <AssignmentCard key={item.id} item={item} refresh={() => void assignments.refetch()} />)
        : <EmptyHouse title="Nenhuma tarefa da turma" href="/app/aluno/trilhas" action="Ir para a trilha">Quando o professor passar uma tarefa só para a sua turma, ela aparece aqui com o prazo. As atividades das aulas ficam na trilha.</EmptyHouse>}
  </section>;
}

function AssignmentCard({ item, refresh }: { item: StudentAssignment; refresh: () => void }) {
  const [state, setState] = useState<"ready" | "saving" | "saved" | "failed" | "expired">("ready");
  const delivery = item.submission;
  const status = delivery ? deliveryLabels[delivery.status] : { label: "Para fazer", tone: "yellow" as const };
  const expired = item.status === "closed" || Boolean(item.due_at && Date.parse(item.due_at) < Date.now());
  const editable = !expired && delivery?.status !== "approved";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "saving") return;
    const answer = String(new FormData(event.currentTarget).get("answer") ?? "").trim();
    if (!answer) { setState("failed"); return; }
    setState("saving");
    try {
      const saved = await sendAssignment(item.id, answer);
      setState(saved ? "saved" : "expired");
      refresh();
    } catch (error) {
      setState(error && typeof error === "object" && "code" in error && error.code === "22023" ? "expired" : "failed");
    }
  }

  return <article className="brand-card min-w-0 p-5 sm:p-6">
    <div className="flex flex-wrap items-center gap-3">
      <Badge tone={status.tone}>{status.label}</Badge><p className="text-sm text-[var(--muted)]">{item.cohort}</p>
    </div>
    <h2 className="text-card-title mt-3 [overflow-wrap:anywhere]">{item.title}</h2>
    {item.due_at && <p className="mt-2 text-sm font-bold">Prazo {courseworkDate.format(new Date(item.due_at))}</p>}
    {item.instructions && <p className="mt-3 whitespace-pre-wrap [overflow-wrap:anywhere]">{item.instructions}</p>}
    {delivery?.feedback && <div className="mt-4 rounded-lg bg-[var(--surface-alt)] p-4">
      <h3 className="font-bold">Devolutiva do professor</h3>
      <p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere]">{delivery.feedback}</p>
    </div>}
    {editable ? <form method="post" onSubmit={submit} className="mt-4 space-y-3">
      <label className="block text-sm font-bold">
        Sua resposta
        <textarea name="answer" rows={4} maxLength={20000} required defaultValue={delivery?.body ?? ""} className="field-control mt-2 w-full" />
      </label>
      <EcoButton type="submit" disabled={state === "saving"}>{state === "saving" ? "Enviando…" : delivery ? "Reenviar resposta" : "Enviar resposta"}</EcoButton>
    </form> : <>
      {delivery?.body && <p className="mt-4 whitespace-pre-wrap [overflow-wrap:anywhere]">{delivery.body}</p>}
      {expired && <p className="mt-4 text-sm text-[var(--muted)]">O prazo de envio terminou.</p>}
    </>}
    {state === "saved" && <p className="mt-3 text-sm font-bold" role="status">Resposta enviada.</p>}
    {(state === "failed" || state === "expired") && <p className="mt-3 text-sm font-bold" role="alert">
      {state === "expired" ? "A atividade já encerrou ou foi aprovada. Atualize a página para conferir o status." : "Não foi possível enviar a resposta. Confira o texto e tente novamente."}
    </p>}
  </article>;
}
