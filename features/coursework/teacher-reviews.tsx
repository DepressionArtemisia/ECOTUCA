"use client";

import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { EcoButton } from "@/components/brand/eco-button";
import { useAuth } from "@/features/auth/auth-provider";
import { listPendingReviews, reviewAssignment, type ReviewItem } from "@/lib/data/coursework";
import { CourseworkState, courseworkDate } from "./coursework-state";

export function TeacherReviews() {
  const { user } = useAuth();
  const [message, setMessage] = useState("");
  const queue = useQuery({ queryKey: ["coursework-reviews", user?.id], queryFn: () => listPendingReviews(true) });
  return <section className="mx-auto max-w-5xl space-y-4">
    <header className="workspace-intro">
      <div>
        <h1 className="text-display-lg">Avaliações e devolutivas</h1>
        <p className="mt-3 text-[var(--muted)]">Leia as respostas e informe o que o aluno precisa ajustar ou aprove a entrega.</p>
      </div>
    </header>
    {message && <p className="brand-card p-4 text-sm" role="status">{message}</p>}
    {!queue.isSuccess ? <CourseworkState pending={!queue.isError} retry={() => void queue.refetch()} />
      : queue.data.length ? queue.data.map((item) => <ReviewCard key={`${item.id}:${item.submitted_at}`} item={item} done={(saved) => {
        setMessage(saved ? "Devolutiva registrada. O aluno receberá um aviso no painel." : "A entrega foi atualizada ou avaliada. A fila foi recarregada.");
        void queue.refetch();
      }} />) : <p className="brand-card p-5">Nenhuma entrega esperando devolutiva.</p>}
  </section>;
}

function ReviewCard({ item, done }: { item: ReviewItem; done: (saved: boolean) => void }) {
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
      done(await reviewAssignment(item, decision, feedback));
    } catch {
      setFailure("Não foi possível registrar a devolutiva. Tente novamente.");
    } finally {
      setSaving(false);
    }
  }

  return <article className="brand-card min-w-0 p-5 sm:p-6">
    <h2 className="text-card-title [overflow-wrap:anywhere]">{item.assignment}</h2>
    <p className="mt-2 text-sm text-[var(--muted)] [overflow-wrap:anywhere]">{item.student} · {item.cohort} · {courseworkDate.format(new Date(item.submitted_at))}</p>
    <p className="mt-4 whitespace-pre-wrap rounded-lg bg-[var(--surface-alt)] p-4 [overflow-wrap:anywhere]">{item.body ?? "Sem resposta por escrito."}</p>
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
