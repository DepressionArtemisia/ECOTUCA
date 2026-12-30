"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { EcoButton } from "@/components/brand/eco-button";
import { errorText, submitExam, type Answer, type ExamAttempt, type LessonDetail } from "@/lib/data/course";
import { ActivityInput, isAnswered } from "./activity-input";
import { Markdown } from "./markdown";
import { useDraft } from "./use-draft";

const hour = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

export function Exam({ lesson, attempts, userId, onSubmitted }: { lesson: LessonDetail; attempts: ExamAttempt[]; userId?: string; onSubmitted: () => Promise<unknown> }) {
  const last = attempts[0];
  const passed = attempts.find((attempt) => attempt.passed);
  const [running, setRunning] = useState(!userId);
  const [answers, setAnswers, clearDraft] = useDraft<Record<string, Answer>>(`ecotuca:exam:${userId ?? "previa"}:${lesson.id}`, {});
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState("");
  const [warned, setWarned] = useState(false);
  const questions = lesson.activities;
  const given = (id: string): Answer => {
    const question = questions.find((entry) => entry.id === id)!;
    return answers[id] ?? (question.type === "ordering" ? { order: (question.config.items ?? []).map((item) => item.id) } : {});
  };
  const open = questions.filter((question) => !isAnswered(question, given(question.id)));
  const nextTry = last && lesson.retry_minutes ? Date.parse(last.created_at) + lesson.retry_minutes * 60000 : 0;
  const waiting = nextTry > Date.now();

  async function send() {
    if (sending) return;
    if (open.length && !warned) {
      setWarned(true);
      setFailure(`${open.length === 1 ? "Falta responder 1 questão" : `Faltam ${open.length} questões`}. Para entregar assim mesmo, toque de novo em Entregar prova.`);
      return;
    }
    setSending(true);
    setFailure("");
    try {
      await submitExam(lesson.id, Object.fromEntries(questions.map(({ id }) => [id, given(id)])));
      clearDraft();
      setAnswers({});
      clearDraft();
      await onSubmitted();
      setRunning(false);
      setWarned(false);
      document.getElementById("prova")?.scrollIntoView({ block: "start" });
    } catch (error) {
      setFailure(errorText(error, "Não foi possível entregar. Suas respostas continuam guardadas neste aparelho. Tente de novo."));
    } finally {
      setSending(false);
    }
  }

  const shown = passed ?? last;
  return <section id="prova" className="scroll-mt-24 space-y-4">
    {!running && <div className="brand-card p-5 sm:p-6">
      {shown ? <>
        <Badge tone={shown.passed ? "mint" : "coral"}>{shown.passed ? "Aprovado" : "Ainda não foi desta vez"}</Badge>
        <p className="display-2 mt-3">{Math.round(shown.score)}%</p>
        <p className="mt-2 text-[var(--muted)]">Entregue em {hour.format(new Date(shown.created_at))}. A nota mínima é {lesson.passing_score}%.</p>
        {!shown.passed && Object.values(shown.results).some((entry) => entry.critical) && <p className="mt-3 font-bold">Você errou uma questão de segurança. Ela precisa estar certa para a aprovação, porque no passeio a vida das pessoas vem primeiro.</p>}
        {!shown.passed && <p className="mt-3">Veja abaixo o que errou, volte às aulas do assunto e tente de novo quando quiser.</p>}
      </> : <>
        <h2 className="text-card-title">Antes de começar</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5">
          <li>São {questions.length} questões, sem limite de tempo.</li>
          <li>Para passar, você precisa de {lesson.passing_score}%.</li>
          {questions.some((question) => question.is_critical) && <li>As questões marcadas como segurança precisam estar certas.</li>}
          <li>Você pode sair e voltar: as respostas ficam guardadas neste aparelho até a entrega.</li>
          <li>Se não passar, pode tentar de novo{lesson.retry_minutes ? ` depois de ${lesson.retry_minutes >= 60 ? `${Math.round(lesson.retry_minutes / 60)} h` : `${lesson.retry_minutes} min`}` : ""}.</li>
        </ul>
      </>}
      {!passed && (waiting ? <p className="mt-4 font-bold">Nova tentativa a partir de {hour.format(new Date(nextTry))}.</p>
        : <EcoButton size="lg" className="mt-5" onClick={() => setRunning(true)}>{last ? "Tentar de novo" : "Começar a prova"}</EcoButton>)}
    </div>}

    {(running || shown) && questions.map((question, index) => {
      const result = running ? null : shown?.results[question.id];
      return <article key={question.id} className="brand-card min-w-0 p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-bold text-[var(--muted)]">Questão {index + 1} de {questions.length}</p>
          {question.is_critical && <Badge tone="coral">Segurança</Badge>}
          {result && <Badge tone={(result.score ?? 0) >= 100 ? "mint" : (result.score ?? 0) > 0 ? "yellow" : "coral"}>{Math.round(result.score ?? 0)}%</Badge>}
        </div>
        <h3 className="mt-2 text-lg font-bold">{question.title}</h3>
        {question.prompt && <Markdown className="mt-2">{question.prompt}</Markdown>}
        <div className="mt-4"><ActivityInput activity={question} value={running ? given(question.id) : shown?.answers[question.id] ?? {}} result={result} disabled={!running || sending}
          onChange={(value) => { setAnswers({ ...answers, [question.id]: value }); setWarned(false); setFailure(""); }} /></div>
        {result?.explanation && <div className="callout callout-plain mt-3"><p className="callout-title">Por quê</p><Markdown>{result.explanation}</Markdown></div>}
      </article>;
    })}
    {running && userId && <div className="brand-card flex flex-wrap items-center justify-between gap-3 p-5">
      <p className="font-bold">{questions.length - open.length} de {questions.length} respondidas</p>
      <EcoButton size="lg" disabled={sending} onClick={() => void send()}>{sending ? "Entregando…" : "Entregar prova"}</EcoButton>
      {failure && <p role="alert" className="w-full font-bold">{failure}</p>}
    </div>}
    {!userId && <p className="text-sm text-[var(--muted)]">Prévia: a prova não pode ser entregue aqui.</p>}
  </section>;
}
