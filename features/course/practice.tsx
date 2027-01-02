"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { EcoButton } from "@/components/brand/eco-button";
import { answerDone, errorText, submitActivity, type Activity, type Answer, type SavedAnswer, type SubmitResult } from "@/lib/data/course";
import { ActivityInput, isAnswered } from "./activity-input";
import { Markdown } from "./markdown";
import { useDraft } from "./use-draft";

const typeNames: Record<Activity["type"], string> = {
  single_choice: "Pergunta", multiple_choice: "Mais de uma resposta", true_false: "Verdadeiro ou falso", ordering: "Coloque em ordem",
  matching: "Ligue os pares", classify: "Separe por grupo", fill_blank: "Complete", scenario: "Decida na trilha",
  checklist: "Tarefa de campo", reflection: "Diário de bordo", open_text: "Resposta para o professor"
};

export function PracticeCard({ activity, saved, userId, position, next, onSaved }: {
  activity: Activity; saved?: SavedAnswer; userId?: string; position: number; next?: () => void; onSaved: (result: SubmitResult) => void;
}) {
  const written = activity.type === "open_text" || activity.type === "reflection";
  const [value, setValue, clearDraft] = useDraft<Answer>(`ecotuca:answer:${userId ?? "previa"}:${activity.id}`, saved?.answer ?? {});
  const [outcome, setOutcome] = useState<SubmitResult | null>(null);
  const [editing, setEditing] = useState(!saved);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState("");
  const done = outcome?.done ?? answerDone(activity, saved);
  const status = outcome?.status ?? saved?.status;
  const feedback = outcome ? null : saved?.feedback;
  const result = editing ? null : outcome ?? saved?.result;
  const score = outcome?.score ?? saved?.result.score;
  const answer = activity.type === "ordering" && !value.order ? { order: (activity.config.items ?? []).map(({ id }) => id) } : value;

  async function send() {
    if (sending) return;
    setSending(true);
    setFailure("");
    try {
      const response = await submitActivity(activity.id, answer);
      setOutcome(response);
      setEditing(false);
      clearDraft();
      onSaved(response);
    } catch (error) {
      setFailure(errorText(error, "Não foi possível enviar. Sua resposta continua guardada neste aparelho. Tente de novo."));
    } finally {
      setSending(false);
    }
  }

  const label = status === "approved" ? "Aprovada" : status === "changes_requested" ? "Revisão pedida" : status === "submitted" && done
    ? "Enviada ao professor" : done ? "Feita" : saved || outcome ? "Tente de novo" : activity.is_required ? "Para fazer" : "Opcional";
  return <article className="brand-card min-w-0 p-5 sm:p-6" id={`atividade-${activity.id}`}>
    <div className="flex flex-wrap items-center gap-2">
      <p className="text-sm font-bold text-[var(--muted)]">{position}. {typeNames[activity.type]}</p>
      {(label !== "Para fazer") && <Badge tone={done ? "mint" : status === "changes_requested" ? "coral" : "yellow"}>{label}</Badge>}
    </div>
    <h3 className="text-section-title mt-2">{activity.title}</h3>
    {activity.prompt && <Markdown className="mt-3">{activity.prompt}</Markdown>}
    {feedback && <div className="callout callout-blue mt-4"><p className="callout-title">Devolutiva do professor</p><p className="whitespace-pre-wrap">{feedback}</p></div>}
    <div className="mt-4"><ActivityInput activity={activity} value={answer} onChange={setValue} result={result} disabled={!editing || sending} /></div>
    {activity.type === "reflection" && <p className="mt-2 text-sm text-[var(--muted)]">O diário é para você. O professor não recebe este texto.</p>}

    <div aria-live="polite">
      {!editing && score !== undefined && <p className="mt-4 text-lg font-bold">{score >= 100 ? "Tudo certo!" : done ? `Você acertou ${score}% e já pode seguir.` : `Você acertou ${score}%. Para seguir, chegue a ${activity.min_score}%.`}</p>}
      {result?.note && <p className="mt-2">{result.note}</p>}
      {result?.explanation && <div className="callout callout-plain mt-3"><p className="callout-title">Por quê</p><Markdown>{result.explanation}</Markdown></div>}
    </div>
    {failure && <p role="alert" className="mt-3 font-bold">{failure}</p>}
    {!userId ? <p className="mt-4 text-sm text-[var(--muted)]">Prévia: as respostas não são enviadas.</p>
      : editing ? <EcoButton className="mt-4 w-full sm:w-auto" disabled={sending || !isAnswered(activity, answer)} onClick={() => void send()}>
        {sending ? "Enviando…" : activity.type === "open_text" ? "Enviar ao professor" : written ? "Guardar no diário" : activity.type === "checklist" ? "Concluir tarefa" : "Conferir resposta"}
      </EcoButton>
        : <div className="mt-5 flex flex-wrap gap-2">
          {done && next && <EcoButton className="w-full sm:w-auto" onClick={next}>Próxima atividade</EcoButton>}
          {status !== "approved" && activity.type !== "checklist" && <EcoButton variant={done ? "outline" : "primary"} className="w-full sm:w-auto" onClick={() => { setEditing(true); setOutcome(null); if (activity.type === "scenario") setValue({ path: [] }); }}>
            {written ? "Editar resposta" : done ? "Refazer" : "Tentar de novo"}
          </EcoButton>}
        </div>}
  </article>;
}
