"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, MessageCircle } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Casa, casaFills } from "@/components/brand/casa";
import { HouseRow } from "@/components/brand/house-row";
import { EcoButton } from "@/components/brand/eco-button";
import { buttonVariants } from "@/components/ui/button";
import { CourseworkState } from "@/features/coursework/coursework-state";
import { LessonEditor } from "@/features/admin/lesson-editor";
import { EcoVideoPlayer } from "@/features/video/eco-video-player";
import { FirstSteps } from "@/features/student/first-steps";
import { useStudentDetails } from "@/features/student/use-student";
import { houseShape, moduleName, moduleTone, toneInk } from "@/lib/course-path";
import { answerDone, completeLesson, errorText, loadLesson, touchLesson, type LessonBundle } from "@/lib/data/course";
import { Arrival } from "./arrival";
import { kindLabels, useCourseAccess } from "./course-view";
import { Exam } from "./exam";
import { Materials } from "./materials";
import { PracticeCard } from "./practice";
import { Reading, useReading } from "./reading";

export function LessonView({ lessonId }: { lessonId: string }) {
  const { userId, studentId, base } = useCourseAccess();
  const { details, needsFirstSteps } = useStudentDetails();
  const bundle = useQuery({ queryKey: ["lesson", lessonId, userId], enabled: Boolean(userId), refetchOnWindowFocus: false, queryFn: () => loadLesson(lessonId, studentId) });
  if (!bundle.isSuccess) return <CourseworkState pending={!bundle.isError} retry={() => void bundle.refetch()} />;
  const step = bundle.data?.course.modules.flatMap((module) => module.lessons).find(({ id }) => id === lessonId);
  if (!bundle.data || !step) return <section className="brand-card p-5"><h1 className="text-section-title">Aula indisponível</h1><p className="mt-2 text-[var(--muted)]">Confira as aulas da sua matrícula.</p><Link className="inline-action mt-3" href={`${base}/trilhas`}>Ver trilhas</Link></section>;
  if (needsFirstSteps && details) return <div className="mx-auto max-w-4xl space-y-5"><h1 className="text-section-title">Antes da aula, três perguntas</h1><FirstSteps details={details} /></div>;
  if (step.state === "locked") return <section className="mx-auto max-w-3xl py-6">
    <Casa dim shape={2} className="w-24" /><h1 className="text-section-title mt-4">Esta casa ainda está fechada</h1>
    <p className="mt-3 text-lg text-[var(--muted)]">Conclua as etapas anteriores para abrir “{step.title}”.</p>
    <Link className={buttonVariants({ className: "mt-5" })} href={`${base}/trilhas/${bundle.data.course.id}`}>Voltar à trilha</Link>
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
  const [arrived, setArrived] = useState(false);
  const firstOpen = lesson.activities.findIndex((activity) => !answerDone(activity, saved.get(activity.id)));
  const [active, setActive] = useState(Math.max(0, firstOpen));
  const practice = useRef<HTMLElement>(null);
  const tone = moduleTone(moduleIndex);
  const missing = lesson.activities.filter((activity) => activity.is_required && !doneNow.has(activity.id) && !answerDone(activity, saved.get(activity.id)));
  const finished = state === "completed" || state === "awaiting_review";
  // Quem volta a uma aula já começada ou concluída encontra o texto inteiro.
  const reading = useReading(lesson.id, lesson.content, Boolean(studentId) && !finished && !bundle.answers.length);
  const video = lesson.video_provider === "youtube" && lesson.video_id && /^[A-Za-z0-9_-]{11}$/.test(lesson.video_id) ? lesson.video_id : null;

  useEffect(() => { if (studentId) void touchLesson(studentId, lesson.id); }, [studentId, lesson.id]);

  // Uma atividade por vez para o aluno. Quem revisa o curso vê todas.
  function show(index: number) {
    setActive(index);
    practice.current?.scrollIntoView({ block: "start" });
  }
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
      const outcome = await completeLesson(lesson.id);
      await update();
      if (outcome === "missing") setFailure("Ainda falta uma atividade desta etapa.");
      else setArrived(true);
    } catch (error) {
      setFailure(errorText(error));
    } finally {
      setWorking(false);
    }
  }

  const isDone = (index: number) => doneNow.has(lesson.activities[index].id) || answerDone(lesson.activities[index], saved.get(lesson.activities[index].id));
  const nextActivity = lesson.activities.findIndex((_, index) => index !== active && !isDone(index));
  const passedExam = bundle.attempts.some((attempt) => attempt.passed);
  const question = `/app/mensagens?nova=1&aula=${lesson.id}&assunto=${encodeURIComponent(lesson.title)}`;

  return <article className="mx-auto max-w-5xl space-y-7" style={{ "--tone": casaFills[tone], "--tone-ink": toneInk[tone] } as CSSProperties}>
    {lesson.content && <ReadingBar part={reading.done ? undefined : reading.shown / reading.parts.length} />}
    <header className="lesson-head">
      <Link href={`${base}/trilhas/${course.id}`} className="inline-flex min-h-8 items-center gap-2 justify-self-start font-bold hover:underline"><ArrowLeft size={17} aria-hidden="true" /> {moduleName(course, moduleIndex)}: {courseModule.title}</Link>
      <h1>{lesson.title}</h1>
      {lesson.description && <p className="max-w-[52ch] text-lg sm:text-xl">{lesson.description}</p>}
      <p className="flex flex-wrap gap-x-5 font-bold"><span>{kindLabels[lesson.kind]}{lesson.duration_minutes ? `, ${lesson.duration_minutes} min` : ""}</span>
        {finished && studentId && <span className="inline-flex items-center gap-1.5"><Check size={18} aria-hidden="true" />{state === "completed" ? "Casa acesa" : "Com o professor"}</span>}</p>
      {studentId && <HouseRow module={courseModule} index={moduleIndex} tone={tone === "blue" ? "yellow" : "blue"} small />}
    </header>
    {admin && <LessonEditor lesson={lesson} onSaved={update} />}
    {video && userId && <EcoVideoPlayer key={lesson.id} lessonId={lesson.id} title={lesson.title} videoId={video} userId={userId} durationSeconds={lesson.video_duration_seconds ?? (lesson.duration_minutes ?? 0) * 60} />}
    {lesson.content && <Reading reading={reading} content={lesson.content} />}
    {reading.done && <Materials items={lesson.materials} />}
    {!video && !lesson.content && !lesson.materials.length && !lesson.activities.length && <p className="brand-card p-5">Esta etapa ainda está sem material.</p>}

    {!reading.done ? null : lesson.kind === "exam" ? <Exam lesson={lesson} attempts={bundle.attempts} userId={studentId} onSubmitted={async () => {
      await update();
      const fresh = cache.getQueryData<LessonBundle>(["lesson", lesson.id, userId]);
      if (studentId && !passedExam && fresh?.attempts.some((attempt) => attempt.passed)) setArrived(true);
    }} />
      : lesson.activities.length > 0 && <section ref={practice} className="practice scroll-mt-20" aria-labelledby="atividades">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <h2 id="atividades" className="text-section-title">{lesson.kind === "project" ? "Seu projeto" : lesson.kind === "review" ? "Revise jogando" : "Agora é com você"}</h2>
          {studentId && lesson.activities.length > 1 && <nav className="practice-steps" aria-label="Atividades desta etapa">{lesson.activities.map((activity, index) =>
            <button key={activity.id} type="button" className="practice-step" aria-current={index === active ? "step" : undefined} aria-label={`Atividade ${index + 1}: ${activity.title}${isDone(index) ? ", feita" : ""}`} onClick={() => show(index)}>
              <Casa tone={tone} shape={houseShape(moduleIndex, index + 2)} lit={isDone(index)} dim={!isDone(index)} /></button>)}</nav>}
        </div>
        {lesson.activities.map((activity, index) => (!studentId || index === active) && <PracticeCard key={activity.id} activity={activity} position={index + 1} saved={saved.get(activity.id)} userId={studentId}
          next={nextActivity >= 0 ? () => show(nextActivity) : undefined}
          onSaved={(result) => {
            if (!result.done) return;
            setDoneNow((current) => new Set(current).add(activity.id));
            // Guarda a resposta na memória da tela, para a pessoa poder ir e voltar entre as atividades.
            if (finished || !activity.is_required || !missing.every(({ id }) => id === activity.id)) void refresh();
            else void finish();
          }} />)}
      </section>}

    <footer className="space-y-5 border-t-4 border-[var(--tone)] pt-6">
      {studentId && reading.done && <div aria-live="polite" className="text-lg">
        {state === "completed" ? <p className="flex items-center gap-2 font-bold"><Check size={22} aria-hidden="true" /> Etapa concluída{course.ready ? ". Você terminou o curso!" : "."}</p>
          : state === "awaiting_review" ? <p className="font-bold">Enviado. O professor vai avaliar e você recebe um aviso. Enquanto isso, pode seguir para a próxima etapa.</p>
            : lesson.kind === "exam" ? <p>A etapa conclui quando você passar na prova.</p>
              : missing.length ? <p>Para acender esta casa, falta: {missing.map((activity, index) => <span key={activity.id}>{index > 0 && ", "}<button type="button" className="text-link text-left" onClick={() => show(lesson.activities.indexOf(activity))}>{activity.title}</button></span>)}.</p>
                : <EcoButton size="lg" className="w-full sm:w-auto" disabled={working} onClick={() => void finish()}><Check size={18} aria-hidden="true" /> {working ? "Salvando…" : "Concluir etapa"}</EcoButton>}
        {failure && <p role="alert" className="mt-3 font-bold">{failure}</p>}
      </div>}
      <nav className="flex flex-wrap items-center justify-between gap-3" aria-label="Etapas do curso">
        {previous ? <Link href={`${base}/aulas/${previous.id}`} className={buttonVariants({ variant: "outline" })}><ArrowLeft size={17} aria-hidden="true" /> Anterior</Link> : <span />}
        {next && next.state !== "locked" ? <Link href={`${base}/aulas/${next.id}`} className={buttonVariants({ variant: finished || !studentId ? "primary" : "outline" })}>Próxima <ArrowRight size={17} aria-hidden="true" /></Link>
          : (!next || course.ready) && <Link href={`${base}/trilhas/${course.id}${course.ready ? "#certificado" : ""}`} className={buttonVariants()}>{course.ready && studentId ? "Pegar meu certificado" : "Voltar à trilha"}</Link>}
      </nav>
      {studentId && <Link href={question} className="inline-action"><MessageCircle size={19} aria-hidden="true" /> Tenho uma dúvida sobre esta etapa</Link>}
    </footer>
    {arrived && <Arrival course={course} lessonId={lesson.id} base={base} onClose={() => setArrived(false)} />}
  </article>;
}

// Quanto da leitura já passou. Escreve direto no estilo para não redesenhar a aula a cada rolagem.
function ReadingBar({ part }: { part?: number }) {
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const text = document.getElementById("leitura");
    if (!text) return;
    if (part !== undefined) { bar.current?.style.setProperty("--read", String(part)); return; }
    let frame = 0;
    const measure = () => {
      frame = 0;
      const box = text.getBoundingClientRect();
      const length = Math.max(1, box.height - window.innerHeight * .6);
      bar.current?.style.setProperty("--read", String(Math.min(1, Math.max(0, (80 - box.top) / length))));
    };
    const plan = () => { frame ||= requestAnimationFrame(measure); };
    measure();
    window.addEventListener("scroll", plan, { passive: true });
    window.addEventListener("resize", plan);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", plan); window.removeEventListener("resize", plan); };
  }, [part]);
  return <div className="reading-bar" aria-hidden="true"><i ref={bar} /></div>;
}
