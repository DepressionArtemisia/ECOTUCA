"use client";

import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { EcoButton } from "@/components/brand/eco-button";
import { useAuth } from "@/features/auth/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Markdown } from "@/features/course/markdown";
import { listActivityReviews, reviewActivity, type ActivityReview } from "@/lib/data/course";
import { listPendingReviews, reviewAssignment } from "@/lib/data/coursework";
import { CourseworkState, courseworkDate } from "./coursework-state";

export function TeacherReviews() {
  const { user } = useAuth();
  const [message, setMessage] = useState("");
  const queue = useQuery({ queryKey: ["coursework-reviews", user?.id], refetchInterval: 20000, queryFn: async () => {
    const [assignments, activities] = await Promise.all([listPendingReviews(true), listActivityReviews()]);
    return { assignments, activities };
  } });
  const waiting = queue.data ? queue.data.assignments.length + queue.data.activities.length : 0;
  const done = (saved: boolean) => {
    setMessage(saved ? "Devolutiva registrada. O aluno receberá um aviso no painel." : "A entrega foi atualizada ou avaliada. A fila foi recarregada.");
    void queue.refetch();
  };
  return <section className="mx-auto max-w-5xl space-y-4">
    <header className="workspace-intro">
      <div>
        <h1 className="text-display-lg">Avaliações e devolutivas</h1>
        <p className="mt-3 text-[var(--muted)]">Leia as respostas e informe o que o aluno precisa ajustar ou aprove a entrega.{waiting >= 50 ? " As mais antigas aparecem primeiro, 50 por vez." : waiting > 1 && ` São ${waiting} esperando, começando pelas mais antigas.`}</p>
      </div>
    </header>
    {message && <p className="brand-card sticky top-[4.75rem] z-10 p-4 font-bold" role="status">{message}</p>}
    {!queue.isSuccess ? <CourseworkState pending={!queue.isError} retry={() => void queue.refetch()} />
      : queue.data.assignments.length + queue.data.activities.length ? <>
        {queue.data.activities.map((item) => <ReviewCard key={`${item.activity_id}:${item.student_id}:${item.submitted_at}`} done={done} title={item.activity}
          detail={[item.student, item.lesson, courseworkDate.format(new Date(item.submitted_at)), item.attempts > 1 ? `${item.attempts}ª versão` : ""]} body={item.body} context={item}
          review={(decision, note) => reviewActivity(item, decision, note)} />)}
        {queue.data.assignments.map((item) => <ReviewCard key={`${item.id}:${item.submitted_at}`} done={done} title={item.assignment}
          detail={[item.student, item.cohort, courseworkDate.format(new Date(item.submitted_at))]} body={item.body}
          review={(decision, note) => reviewAssignment(item, decision, note)} />)}
      </> : <p className="brand-card p-5">Nenhuma entrega esperando devolutiva.</p>}
  </section>;
}

function ReviewCard({ title, detail, body, context, review, done }: {
  title: string; detail: string[]; body: string | null; context?: ActivityReview;
  review: (decision: "approved" | "changes_requested", note: string) => Promise<boolean>; done: (saved: boolean) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const button = (event.nativeEvent as SubmitEvent).submitter;
    const decision = button instanceof HTMLButtonElement && button.value === "changes_requested" ? "changes_requested" : "approved";
    const feedback = String(new FormData(event.currentTarget).get("feedback") ?? "").trim();
    if (decision === "changes_requested" && !feedback) { setFailure("Escreva uma orientação para o aluno antes de pedir a revisão."); return; }
    setSaving(true);
    setFailure("");
    try {
      done(await review(decision, feedback));
    } catch {
      setFailure("Não foi possível registrar a devolutiva. Tente novamente.");
    } finally {
      setSaving(false);
    }
  }

  return <article className="brand-card min-w-0 p-5 sm:p-6">
    <h2 className="text-card-title [overflow-wrap:anywhere]">{title}</h2>
    <p className="mt-2 text-sm text-[var(--muted)] [overflow-wrap:anywhere]">{detail.filter(Boolean).join(" · ")}</p>
    {context?.blocks_completion && <Badge tone="orange" className="mt-2">O aluno depende desta aprovação para o certificado</Badge>}
    {context && (context.prompt || context.criteria?.length) && <details className="mt-3"><summary className="inline-action cursor-pointer text-sm">Ver o enunciado e os critérios</summary>
      {context.prompt && <Markdown>{context.prompt}</Markdown>}
      {context.criteria?.length ? <ul className="mt-2 list-disc pl-5">{context.criteria.map((item) => <li key={item}>{item}</li>)}</ul> : null}
    </details>}
    <p className="mt-4 whitespace-pre-wrap rounded-lg bg-[var(--surface-alt)] p-4 [overflow-wrap:anywhere]">{body ?? "Sem resposta por escrito."}</p>
    <form method="post" onSubmit={submit} className="mt-4 space-y-3">
      <label className="block text-sm font-bold">
        Devolutiva
        <textarea name="feedback" rows={3} maxLength={5000} className="field-control mt-2 w-full" />
      </label>
      <div className="flex flex-wrap gap-2">
        <EcoButton type="submit" value="changes_requested" variant="outline" disabled={saving}>Pedir revisão</EcoButton>
        <EcoButton type="submit" value="approved" disabled={saving}>Aprovar entrega</EcoButton>
      </div>
      {failure && <p role="alert" className="text-sm font-bold">{failure}</p>}
    </form>
  </article>;
}
