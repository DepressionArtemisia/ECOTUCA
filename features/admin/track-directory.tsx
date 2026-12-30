"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useState, type ChangeEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EcoButton } from "@/components/brand/eco-button";
import { useAuth } from "@/features/auth/auth-provider";
import { CourseworkState } from "@/features/coursework/coursework-state";
import { checkCourse } from "@/lib/course-package";
import { errorText, loadCourses, rpc, type Course } from "@/lib/data/course";

type Checked = ReturnType<typeof checkCourse>;

export function TrackDirectory() {
  const { user } = useAuth();
  const tracks = useQuery({ queryKey: ["admin-track-directory", user?.id], queryFn: () => loadCourses() });
  return <section className="mx-auto max-w-6xl space-y-4">
    <header className="workspace-intro"><div>
      <h1 className="text-display-lg">Trilhas da formação</h1>
      <p className="mt-3 text-[var(--muted)]">Importe um curso, confira cada etapa como o aluno vai ver e publique quando estiver aprovado.</p>
    </div></header>
    <CourseImport onImported={() => void tracks.refetch()} />
    {!tracks.isSuccess ? <CourseworkState pending={!tracks.isError} retry={() => void tracks.refetch()} /> :
      tracks.data.length ? <ul className="grid gap-4 md:grid-cols-2">{tracks.data.map((track) => <TrackCard key={track.id} track={track} refresh={() => void tracks.refetch()} />)}</ul>
        : <p className="brand-card p-5">Nenhuma trilha cadastrada até agora.</p>}
  </section>;
}

function CourseImport({ onImported }: { onImported: () => void }) {
  const [checked, setChecked] = useState<Checked | null>(null);
  const [state, setState] = useState<"idle" | "sending">("idle");
  const [message, setMessage] = useState<{ text: string; failed?: boolean } | null>(null);

  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setMessage(null);
    setChecked(file ? checkCourse(await file.text()) : null);
  }
  async function send() {
    if (!checked?.ok || state === "sending") return;
    setState("sending");
    setMessage(null);
    try {
      const report = await rpc<{ lessons: number; draft: number; archived: number }>("import_course", { p_package: checked.data });
      setMessage({ text: `Curso importado: ${report.lessons} etapas. ${report.draft ? `${report.draft} em rascunho, invisíveis para os alunos até a publicação.` : "As etapas já publicadas foram atualizadas."}${report.archived ? ` ${report.archived} etapas que saíram do pacote foram arquivadas.` : ""}` });
      setChecked(null);
      onImported();
    } catch (error) {
      setMessage({ failed: true, text: errorText(error, "Não foi possível importar. Nada foi alterado.") });
    } finally {
      setState("idle");
    }
  }
  return <section className="brand-card p-5 sm:p-6">
    <h2 className="text-card-title">Importar curso</h2>
    <label className="mt-3 block text-sm font-bold">Pacote do curso (.json)
      <input type="file" accept=".json,application/json" onChange={(event) => void pick(event)} className="mt-2 block w-full max-w-lg" />
    </label>
    {checked && !checked.ok && <div role="alert" className="mt-4">
      <p className="font-bold">O pacote tem {checked.problems.length === 1 ? "um problema" : `${checked.problems.length} problemas`} e não foi importado.</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm [overflow-wrap:anywhere]">{checked.problems.slice(0, 20).map((problem) => <li key={problem}>{problem}</li>)}</ul>
    </div>}
    {checked?.ok && <div className="mt-4">
      <p><b>{checked.summary.title}</b>: {checked.summary.modules} módulos, {checked.summary.lessons} etapas, {checked.summary.activities} atividades e {checked.summary.exams} {checked.summary.exams === 1 ? "prova" : "provas"}.</p>
      <p className="mt-1 text-sm text-[var(--muted)]">Se este curso já foi importado, os textos são atualizados e o progresso dos alunos é mantido.</p>
      <EcoButton className="mt-3" disabled={state === "sending"} onClick={() => void send()}>{state === "sending" ? "Importando…" : "Importar curso"}</EcoButton>
    </div>}
    {message && <p role={message.failed ? "alert" : "status"} className="mt-4 font-bold">{message.text}</p>}
  </section>;
}

function TrackCard({ track, refresh }: { track: Course; refresh: () => void }) {
  const [step, setStep] = useState<"idle" | "confirm" | "sending">("idle");
  const [failure, setFailure] = useState("");
  const lessons = track.modules.flatMap((module) => module.lessons);
  const visible = lessons.filter((lesson) => lesson.status === "published").length;
  const live = track.status === "published";
  const pending = live && visible < lessons.length;

  async function publish(published: boolean) {
    setStep("sending");
    setFailure("");
    try {
      await rpc<number>("set_track_published", { p_track: track.id, p_published: published });
      refresh();
    } catch (error) {
      setFailure(errorText(error));
    } finally {
      setStep("idle");
    }
  }
  return <li className="brand-card min-w-0 p-5 [overflow-wrap:anywhere]">
    <Badge tone={live ? "mint" : "yellow"}>{live ? "Publicada" : "Rascunho"}</Badge>
    <h2 className="text-card-title mt-3">{track.title}</h2>
    {track.description && <p className="mt-2 text-[var(--muted)]">{track.description}</p>}
    <p className="mt-3 text-sm">{track.modules.length} módulos. {visible} de {lessons.length} etapas publicadas.{track.certificate_enabled ? " Emite certificado." : ""}</p>
    {step === "confirm" ? <div className="mt-4">
      <p className="font-bold">{live && !pending ? "Os alunos deixam de ver o curso. O progresso fica guardado." : `${lessons.length} etapas ficarão visíveis para os alunos matriculados.`}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <EcoButton onClick={() => void publish(!live || pending)}>{live && !pending ? "Tirar do ar" : "Publicar agora"}</EcoButton>
        <EcoButton variant="outline" onClick={() => setStep("idle")}>Cancelar</EcoButton>
      </div>
    </div> : <div className="mt-4 flex flex-wrap gap-2">
      <Link href={`/app/admin/trilhas/${track.id}`} className={buttonVariants()}>Conferir e editar</Link>
      {lessons.length > 0 && <EcoButton variant="outline" disabled={step === "sending"} onClick={() => setStep("confirm")}>{step === "sending" ? "Salvando…" : pending ? "Publicar etapas novas" : live ? "Tirar do ar" : "Publicar"}</EcoButton>}
    </div>}
    {failure && <p role="alert" className="mt-3 font-bold">{failure}</p>}
  </li>;
}
