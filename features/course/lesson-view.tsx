"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, Clock, Lock, MessageCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { EcoButton } from "@/components/brand/eco-button";
import { buttonVariants } from "@/components/ui/button";
import { CourseworkState } from "@/features/coursework/coursework-state";
import { LessonEditor } from "@/features/admin/lesson-editor";
import { EcoVideoPlayer } from "@/features/video/eco-video-player";
import { answerDone, completeLesson, errorText, loadLesson, touchLesson, type LessonBundle } from "@/lib/data/course";
import { kindLabels, useCourseAccess } from "./course-view";
import { Exam } from "./exam";
import { Markdown } from "./markdown";
import { Materials } from "./materials";
import { PracticeCard } from "./practice";

export function LessonView({ lessonId }: { lessonId: string }) {
  const { userId, studentId, base } = useCourseAccess();
  const bundle = useQuery({ queryKey: ["lesson", lessonId, userId], enabled: Boolean(userId), refetchOnWindowFocus: false, queryFn: () => loadLesson(lessonId, studentId) });
  if (!bundle.isSuccess) return <CourseworkState pending={!bundle.isError} retry={() => void bundle.refetch()} />;
  const step = bundle.data?.course.modules.flatMap((module) => module.lessons).find(({ id }) => id === lessonId);
  if (!bundle.data || !step) return <section className="brand-card p-5"><h1 className="text-section-title">Aula indisponível</h1><p className="mt-2 text-[var(--muted)]">Confira as aulas da sua matrícula.</p><Link className="inline-action mt-3" href={`${base}/trilhas`}>Ver trilhas</Link></section>;
  if (step.state === "locked") return <section className="brand-card p-5 sm:p-8">
    <Lock size={26} aria-hidden="true" /><h1 className="text-section-title mt-3">Esta etapa ainda está fechada</h1>
    <p className="mt-2 text-[var(--muted)]">Conclua as etapas anteriores para abrir “{step.title}”.</p>
    <Link className={buttonVariants({ className: "mt-4" })} href={`${base}/trilhas/${bundle.data.course.id}`}>Voltar ao curso</Link>
  </section>;
  return <OpenLesson key={lessonId} bundle={bundle.data} refresh={() => bundle.refetch()} />;
}

function OpenLesson({ bundle, refresh }: { bundle: LessonBundle; refresh: () => Promise<unknown> }) {
  const { userId, studentId, admin, base } = useCourseAccess();
  const cache = useQueryClient();
  const { lesson, course } = bundle;
  const steps = course.modules.flatMap((module) => module.lessons);
  const position = steps.findIndex(({ id }) => id === lesson.id);
  const state = steps[position].state;
  const moduleIndex = course.modules.findIndex((module) => module.lessons.some(({ id }) => id === lesson.id));
  const courseModule = course.modules[moduleIndex];
  const previous = steps[position - 1];
  const next = steps[position + 1];
  const saved = new Map(bundle.answers.map((answer) => [answer.activity_id, answer]));
  const [doneNow, setDoneNow] = useState<Set<string>>(new Set());
  const [working, setWorking] = useState(false);
  const [failure, setFailure] = useState("");
  const missing = lesson.activities.filter((activity) => activity.is_required && !doneNow.has(activity.id) && !answerDone(activity, saved.get(activity.id)));
  const finished = state === "completed" || state === "awaiting_review";
  const video = lesson.video_provider === "youtube" && lesson.video_id && /^[A-Za-z0-9_-]{11}$/.test(lesson.video_id) ? lesson.video_id : null;

  useEffect(() => { if (studentId) void touchLesson(studentId, lesson.id); }, [studentId, lesson.id]);

  async function update() {
    await refresh();
    void cache.invalidateQueries({ queryKey: ["course", course.id] });
    void cache.invalidateQueries({ queryKey: ["courses"] });
  }
  async function finish() {
    if (working || !studentId) return;
    setWorking(true);
    setFailure("");
    try {
      if (await completeLesson(lesson.id) === "missing") setFailure("Ainda falta uma atividade desta etapa.");
      await update();
    } catch (error) {
      setFailure(errorText(error));
    } finally {
      setWorking(false);
    }
  }

  return <article className="mx-auto max-w-4xl space-y-5">
    <header>
      <Link href={`${base}/trilhas/${course.id}`} className="inline-action text-sm"><ArrowLeft size={16} aria-hidden="true" /> {course.title}</Link>
      <p className="mt-2 text-sm font-bold text-[var(--muted)]">Módulo {moduleIndex + 1}: {courseModule.title}. Etapa {courseModule.lessons.findIndex(({ id }) => id === lesson.id) + 1} de {courseModule.lessons.length}</p>
      <h1 className="text-section-title mt-2">{lesson.title}</h1>
      {lesson.description && <p className="mt-3 max-w-[65ch] text-lg text-[var(--muted)]">{lesson.description}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Badge tone={lesson.kind === "exam" ? "coral" : lesson.kind === "review" ? "blue" : lesson.kind === "project" ? "orange" : "yellow"}>{kindLabels[lesson.kind]}</Badge>
        {lesson.duration_minutes ? <span className="inline-flex items-center gap-1.5 text-sm text-[var(--muted)]"><Clock size={15} aria-hidden="true" />{lesson.duration_minutes} min</span> : null}
        {finished && studentId && <Badge tone="mint">{state === "completed" ? "Concluída" : "Com o professor"}</Badge>}
      </div>
    </header>
    {admin && <LessonEditor lesson={lesson} onSaved={update} />}
    {video && userId && <EcoVideoPlayer key={lesson.id} lessonId={lesson.id} title={lesson.title} videoId={video} userId={userId} durationSeconds={lesson.video_duration_seconds ?? (lesson.duration_minutes ?? 0) * 60} />}
    {lesson.content && <div className="brand-card p-5 sm:p-8"><Markdown>{lesson.content}</Markdown></div>}
    <Materials items={lesson.materials} />
    {!video && !lesson.content && !lesson.materials.length && !lesson.activities.length && <p className="brand-card p-5">Esta etapa ainda está sem material.</p>}

    {lesson.kind === "exam" ? <Exam lesson={lesson} attempts={bundle.attempts} userId={studentId} onSubmitted={update} />
      : lesson.activities.length > 0 && <section className="space-y-4" aria-labelledby="atividades">
        <h2 id="atividades" className="text-section-title pt-3">{lesson.kind === "project" ? "Seu projeto" : lesson.kind === "review" ? "Revise jogando" : "Agora é com você"}</h2>
        {lesson.activities.map((activity, index) => <PracticeCard key={activity.id} activity={activity} position={index + 1} saved={saved.get(activity.id)} userId={studentId}
          onSaved={(result) => {
            if (!result.done) return;
            setDoneNow((current) => new Set(current).add(activity.id));
            // A última atividade obrigatória já conclui a etapa.
            if (!finished && activity.is_required && missing.every(({ id }) => id === activity.id)) void finish();
          }} />)}
      </section>}

    <footer className="brand-card space-y-4 p-5 sm:p-6">
      {studentId && <div aria-live="polite">
        {state === "completed" ? <p className="flex items-center gap-2 text-lg font-bold"><Check size={20} aria-hidden="true" /> Etapa concluída{course.ready ? ". Você terminou o curso!" : "."}</p>
          : state === "awaiting_review" ? <p className="font-bold">Enviado. O professor vai avaliar e você recebe um aviso. Enquanto isso, pode seguir para a próxima etapa.</p>
            : lesson.kind === "exam" ? <p className="text-[var(--muted)]">A etapa conclui quando você passar na prova.</p>
              : missing.length ? <p className="text-[var(--muted)]">Para concluir, faça: {missing.map((activity, index) => <span key={activity.id}>{index > 0 && ", "}<a className="text-link" href={`#atividade-${activity.id}`}>{activity.title}</a></span>)}.</p>
                : <EcoButton size="lg" className="w-full sm:w-auto" disabled={working} onClick={() => void finish()}><Check size={18} aria-hidden="true" /> {working ? "Salvando…" : "Concluir etapa"}</EcoButton>}
        {failure && <p role="alert" className="mt-3 font-bold">{failure}</p>}
      </div>}
      <nav className="flex flex-wrap items-center justify-between gap-3" aria-label="Etapas do curso">
        {previous ? <Link href={`${base}/aulas/${previous.id}`} className={buttonVariants({ variant: "outline" })}><ArrowLeft size={17} aria-hidden="true" /> Anterior</Link> : <span />}
        {next && next.state !== "locked" ? <Link href={`${base}/aulas/${next.id}`} className={buttonVariants({ variant: finished || !studentId ? "primary" : "outline" })}>Próxima <ArrowRight size={17} aria-hidden="true" /></Link>
          : (!next || course.ready) && <Link href={`${base}/trilhas/${course.id}`} className={buttonVariants()}>{course.ready && studentId ? "Pegar meu certificado" : "Voltar ao curso"}</Link>}
      </nav>
      {studentId && <Link href={`/app/mensagens?nova=1&aula=${lesson.id}&assunto=${encodeURIComponent(lesson.title)}`} className="inline-action text-sm"><MessageCircle size={17} aria-hidden="true" /> Tenho uma dúvida sobre esta etapa</Link>}
    </footer>
  </article>;
}
