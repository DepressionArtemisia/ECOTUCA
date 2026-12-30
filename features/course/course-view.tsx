"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Award, Check, Clock, Lock } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { EcoButton } from "@/components/brand/eco-button";
import { buttonVariants } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/features/auth/auth-provider";
import { CourseworkState } from "@/features/coursework/coursework-state";
import { listAccountCertificates } from "@/lib/data/account-records";
import { errorText, issueCertificate, loadCourses, type Course, type CourseLesson, type LessonKind } from "@/lib/data/course";

export const kindLabels: Record<LessonKind, string> = { lesson: "Aula", review: "Revisão", exam: "Prova", project: "Projeto" };

// O aluno estuda. Professor e coordenação abrem a mesma tela em prévia, sem gravar nada.
export function useCourseAccess() {
  const { user } = useAuth();
  const student = user?.role === "student";
  return {
    userId: user?.id, studentId: student ? user?.id : undefined,
    admin: user?.role === "admin" || user?.role === "super_admin",
    base: student ? "/app/aluno" : user?.role === "teacher" ? "/app/professor" : "/app/admin"
  };
}

export function CourseList() {
  const { userId, studentId, base } = useCourseAccess();
  const courses = useQuery({ queryKey: ["courses", userId], enabled: Boolean(userId), queryFn: () => loadCourses(studentId) });
  return <section className="mx-auto max-w-5xl space-y-4">
    <header className="workspace-intro"><h1 className="text-display-lg">{studentId ? "Minhas trilhas" : "Trilhas"}</h1></header>
    {!courses.isSuccess ? <CourseworkState pending={!courses.isError} retry={() => void courses.refetch()} />
      : courses.data.length ? <ul className="grid gap-4 md:grid-cols-2">{courses.data.map((course) => <li key={course.id} className="brand-card flex min-w-0 flex-col p-5 sm:p-6">
        <h2 className="text-card-title">{course.title}</h2>
        {course.description && <p className="mt-2 text-[var(--muted)]">{course.description}</p>}
        <p className="mt-3 text-sm">{course.modules.length} módulos, {course.modules.reduce((sum, module) => sum + module.lessons.length, 0)} etapas</p>
        {studentId && <><Progress className="mt-3" value={course.total ? course.completed / course.total * 100 : 0} label={`Progresso em ${course.title}`} /><p className="mt-2 text-sm font-bold">{course.completed} de {course.total} concluídas</p></>}
        <Link href={`${base}/trilhas/${course.id}`} className={buttonVariants({ className: "mt-5 self-start" })}>{!studentId ? "Ver o curso" : course.completed ? "Continuar" : "Começar"}</Link>
      </li>)}</ul>
        : <p className="brand-card p-5">{studentId ? "Você ainda não tem trilhas. A coordenação libera o acesso quando sua matrícula sair." : "Nenhuma trilha disponível para o seu perfil."}</p>}
  </section>;
}

export function CourseView({ trackId }: { trackId: string }) {
  const { userId, studentId, base } = useCourseAccess();
  const course = useQuery({ queryKey: ["course", trackId, userId], enabled: Boolean(userId), queryFn: () => loadCourses(studentId, trackId) });
  if (!course.isSuccess) return <CourseworkState pending={!course.isError} retry={() => void course.refetch()} />;
  const track = course.data[0];
  if (!track) return <section className="brand-card p-5"><h1 className="text-section-title">Trilha indisponível</h1><p className="mt-2 text-[var(--muted)]">Confira as trilhas da sua matrícula.</p><Link className="inline-action mt-3" href={`${base}/trilhas`}>Ver trilhas</Link></section>;

  const lessons = track.modules.flatMap((module) => module.lessons);
  const next = lessons.find((lesson) => lesson.state === "open" && lesson.is_required) ?? lessons.find((lesson) => lesson.state === "open");
  const current = track.modules.find((module) => module.lessons.some((lesson) => lesson.id === next?.id)) ?? track.modules[0];
  const waiting = lessons.filter((lesson) => lesson.state === "awaiting_review").length;
  return <section className="mx-auto max-w-5xl space-y-6">
    <header>
      <Link href={`${base}/trilhas`} className="inline-action text-sm">Todas as trilhas</Link>
      <h1 className="text-display-lg mt-1">{track.title}</h1>
      {track.description && <p className="mt-3 max-w-[68ch] text-lg text-[var(--muted)]">{track.description}</p>}
    </header>
    {studentId ? <div className="brand-card grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:p-6">
      <div>
        <p className="font-bold">{track.completed} de {track.total} etapas concluídas</p>
        <Progress className="mt-2" value={track.total ? track.completed / track.total * 100 : 0} label="Progresso no curso" />
        {waiting > 0 && <p className="mt-2 text-sm text-[var(--muted)]">{waiting === 1 ? "Uma etapa espera" : `${waiting} etapas esperam`} a avaliação do professor.</p>}
      </div>
      {next && <Link href={`${base}/aulas/${next.id}`} className={buttonVariants({ size: "lg" })}>{track.completed ? "Continuar" : "Começar o curso"}</Link>}
    </div> : <p className="brand-card p-4 text-sm">Você está vendo o curso como prévia. Todas as etapas ficam abertas e nada é gravado.</p>}

    <div className="space-y-3">
      {track.modules.map((module, index) => {
        const finished = module.lessons.filter((lesson) => lesson.state === "completed").length;
        return <details key={module.id} className="brand-card course-module" open={!studentId ? index === 0 : module.id === current?.id}>
          <summary>
            <span className="module-number" data-done={(studentId && finished === module.lessons.length) || undefined}>{studentId && finished === module.lessons.length ? <Check size={20} aria-label="Módulo concluído" /> : index + 1}</span>
            <span className="min-w-0 flex-1"><span className="block text-lg font-bold leading-snug">{module.title}</span>
              <span className="mt-0.5 block text-sm text-[var(--muted)]">{studentId ? `${finished} de ${module.lessons.length} etapas` : `${module.lessons.length} etapas`}</span></span>
          </summary>
          {module.description && <p className="px-5 pb-3 text-[var(--muted)] sm:px-6">{module.description}</p>}
          <ol className="course-trail">{module.lessons.map((lesson) => <LessonRow key={lesson.id} lesson={lesson} base={base} current={Boolean(studentId) && lesson.id === next?.id} />)}</ol>
        </details>;
      })}
    </div>
    {track.certificate_enabled && studentId && <CertificateStep track={track} userId={studentId} />}
  </section>;
}

function LessonRow({ lesson, base, current }: { lesson: CourseLesson; base: string; current: boolean }) {
  const detail = [kindLabels[lesson.kind], lesson.duration_minutes ? `${lesson.duration_minutes} min` : "", lesson.is_required ? "" : "opcional"].filter(Boolean).join(", ");
  const content = <>
    <span className="trail-node" data-state={current ? "current" : lesson.state} aria-hidden="true">
      {lesson.state === "completed" ? <Check size={15} /> : lesson.state === "locked" ? <Lock size={13} /> : lesson.state === "awaiting_review" ? <Clock size={14} /> : null}
    </span>
    <span className="min-w-0 flex-1"><span className="block font-bold">{lesson.title}</span><span className="block text-sm text-[var(--muted)]">{detail}</span></span>
    {lesson.status === "draft" && <Badge tone="yellow">Rascunho</Badge>}
    {lesson.state === "awaiting_review" && <Badge tone="blue">Com o professor</Badge>}
    <span className="sr-only">{lesson.state === "completed" ? "Concluída" : lesson.state === "locked" ? "Bloqueada: conclua as etapas anteriores" : current ? "Próxima etapa" : ""}</span>
  </>;
  return <li>{lesson.state === "locked" ? <div className="trail-link trail-locked">{content}</div>
    : <Link href={`${base}/aulas/${lesson.id}`} className="trail-link">{content}</Link>}</li>;
}

function CertificateStep({ track, userId }: { track: Course; userId: string }) {
  const { user } = useAuth();
  const router = useRouter();
  const [state, setState] = useState<"idle" | "sending">("idle");
  const [failure, setFailure] = useState("");
  const issued = useQuery({ queryKey: ["account-certificates", userId], queryFn: () => listAccountCertificates(userId) });
  const existing = issued.data?.find((item) => item.trackId === track.id);

  async function issue() {
    if (state === "sending") return;
    setState("sending");
    setFailure("");
    try {
      router.push(`/app/aluno/certificados/${await issueCertificate(track.id)}`);
    } catch (error) {
      setFailure(errorText(error));
      setState("idle");
    }
  }
  return <section className="brand-card flex flex-wrap items-start gap-4 p-5 sm:p-6" aria-labelledby="certificado">
    <span className="workspace-icon shrink-0"><Award size={22} aria-hidden="true" /></span>
    <div className="min-w-0 flex-1 basis-60">
      <h2 id="certificado" className="text-card-title">Certificado</h2>
      {existing ? <><p className="mt-2">Parabéns, {existing.holder}. Seu certificado já foi emitido.</p><Link href={`/app/aluno/certificados/${existing.id}`} className={buttonVariants({ className: "mt-4" })}>Abrir certificado</Link></>
        : track.ready ? <>
          <p className="mt-2">Você concluiu todas as etapas. O certificado vai sair com este nome:</p>
          <p className="mt-1 text-xl font-bold [overflow-wrap:anywhere]">{user?.name}</p>
          <p className="mt-1 text-sm text-[var(--muted)]">O nome está errado ou incompleto? <Link className="text-link" href="/app/mensagens?nova=1">Peça a correção à coordenação</Link> antes de emitir.</p>
          <EcoButton className="mt-4" disabled={state === "sending"} onClick={() => void issue()}>{state === "sending" ? "Emitindo…" : "Emitir meu certificado"}</EcoButton>
          {failure && <p role="alert" className="mt-3 font-bold">{failure}</p>}
        </> : <p className="mt-2 text-[var(--muted)]">Quando você concluir as {track.total} etapas obrigatórias, o certificado com o seu nome sai aqui.</p>}
    </div>
  </section>;
}
