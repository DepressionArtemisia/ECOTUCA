"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useState, type CSSProperties } from "react";
import { Casa, casaFills, type CasaTone } from "@/components/brand/casa";
import { MorroNoite } from "@/components/brand/morro-noite";
import { EcoButton } from "@/components/brand/eco-button";
import { buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/features/auth/auth-provider";
import { CourseworkState } from "@/features/coursework/coursework-state";
import { useStudentDetails } from "@/features/student/use-student";
import { houseShape, isLit, lessonsOf, moduleDone, moduleName, moduleTone, nextLesson, progressText, stepCount, toneInk } from "@/lib/course-path";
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
  // Com uma trilha só, o aluno cai direto no caminho.
  if (studentId && courses.data?.length === 1) return <CourseView trackId={courses.data[0].id} />;
  return <section className="mx-auto max-w-5xl space-y-4">
    <header className="workspace-intro"><h1 className="text-display-lg">{studentId ? "Minhas trilhas" : "Trilhas"}</h1></header>
    {!courses.isSuccess ? <CourseworkState pending={!courses.isError} retry={() => void courses.refetch()} />
      : courses.data.length ? <ul className="grid gap-5">{courses.data.map((course) => {
        const lit = studentId ? lessonsOf(course).filter(isLit).length : 0;
        return <li key={course.id} className="night-panel hill-hero">
          <div className="hill-hero-copy">
            <h2 className="display-3">{course.title}</h2>
            {course.description && <p className="mt-3 max-w-[46ch] text-lg">{course.description}</p>}
            <p className="mt-3 font-bold">{studentId ? progressText(course) : `${course.modules.length} trechos, ${stepCount(lessonsOf(course))}`}</p>
            <Link href={`${base}/trilhas/${course.id}`} className={buttonVariants({ size: "lg", className: "mt-5" })}>{!studentId ? "Ver o curso" : lit ? "Abrir a trilha" : "Começar"}</Link>
          </div>
          <MorroNoite total={lessonsOf(course).length} lit={lit} className="hill-hero-art" />
        </li>;
      })}</ul>
        : <p className="brand-card p-5">{studentId ? "Você ainda não tem trilhas. A coordenação libera o acesso quando sua matrícula sair." : "Nenhuma trilha disponível para o seu perfil."}</p>}
  </section>;
}

export function CourseView({ trackId }: { trackId: string }) {
  const { userId, studentId, base } = useCourseAccess();
  const { avatar, needsFirstSteps } = useStudentDetails();
  const course = useQuery({ queryKey: ["course", trackId, userId], enabled: Boolean(userId), queryFn: () => loadCourses(studentId, trackId) });
  if (!course.isSuccess) return <CourseworkState pending={!course.isError} retry={() => void course.refetch()} />;
  const track = course.data[0];
  if (!track) return <section className="brand-card p-5"><h1 className="text-section-title">Trilha indisponível</h1><p className="mt-2 text-[var(--muted)]">Confira as trilhas da sua matrícula.</p><Link className="inline-action mt-3" href={`${base}/trilhas`}>Ver trilhas</Link></section>;

  const lessons = lessonsOf(track);
  const next = studentId ? nextLesson(track) : undefined;
  const lit = studentId ? lessons.filter(isLit).length : 0;
  const waiting = lessons.filter((lesson) => lesson.state === "awaiting_review").length;
  const current = studentId ? track.modules.findIndex((module) => module.lessons.some(({ id }) => id === next?.id)) : 0;
  return <section className="mx-auto grid max-w-6xl gap-6">
    <header className="night-panel hill-hero">
      <div className="hill-hero-copy">
        <h1>{track.title}</h1>
        {studentId ? <p className="mt-4 max-w-[40ch] text-lg">{lit ? `${progressText(track)}.` : `São ${stepCount(lessons)}, do ponto de encontro até o alto.`}{waiting > 0 && ` ${waiting === 1 ? "Uma etapa espera" : `${waiting} etapas esperam`} o retorno do professor.`}</p>
          : <p className="mt-4 max-w-[44ch] text-lg">Prévia da trilha do aluno: {track.modules.length} trechos, {stepCount(lessons)}. Tudo fica aberto e nada é gravado.</p>}
        {track.ready && studentId && track.certificate_enabled ? <div className="hill-next"><strong>Você chegou ao alto do morro.</strong>
          <a href="#certificado" className={buttonVariants({ size: "lg", className: "mt-4" })}>Ver meu certificado</a></div>
          : next && <div className="hill-next"><strong>{next.title}</strong>
          <Link href={needsFirstSteps ? "/app/aluno" : `${base}/aulas/${next.id}`} className={buttonVariants({ size: "lg", className: "mt-4" })}>{lit ? "Continuar daqui" : "Começar a subida"}</Link></div>}
      </div>
      <MorroNoite total={lessons.length} lit={lit} className="hill-hero-art" />
    </header>

    <div className="stretches">{track.modules.map((module, index) => <Stretch key={module.id} course={track} index={index} base={base} open={index === current} nextId={next?.id} student={Boolean(studentId)} avatar={avatar} />)}</div>
    {track.certificate_enabled && studentId && <CertificateStep track={track} userId={studentId} />}
  </section>;
}

// O caminho vira para um lado e para o outro, como beco de morro. Medidas em rem.
const turns = [0, 2.5, 4.5, 3, .75];

function Stretch({ course, index, base, open, nextId, student, avatar }: {
  course: Course; index: number; base: string; open: boolean; nextId?: string; student: boolean; avatar: { tone: CasaTone; shape: number };
}) {
  const stretch = course.modules[index];
  const tone = moduleTone(index);
  const started = stretch.lessons.some(isLit);
  const required = stretch.lessons.filter((lesson) => lesson.is_required);
  const completed = required.filter((lesson) => lesson.state === "completed").length;
  return <details className="stretch" open={open} style={{ "--tone": casaFills[tone], "--tone-ink": toneInk[tone] } as CSSProperties}>
    <summary>
      <span className="min-w-0"><span className="stretch-count font-bold">{moduleName(course, index)}</span><h2>{stretch.title}</h2>
        <span className="stretch-count mt-1 block">{!student ? stepCount(stretch.lessons) : moduleDone(stretch) ? "Trecho concluído" : started ? `${completed} de ${required.length} etapas concluídas` : stepCount(stretch.lessons)}</span></span>
    </summary>
    <div className="stretch-body">
      <div className="stretch-about">{stretch.description && <p>{stretch.description}</p>}</div>
      <ol className="path">{stretch.lessons.map((lesson, position) => <PathStep key={lesson.id} lesson={lesson} tone={tone} shape={houseShape(index, position)} base={base} now={lesson.id === nextId} avatar={avatar}
        x={turns[position % turns.length]} following={position < stretch.lessons.length - 1 ? turns[(position + 1) % turns.length] : undefined} student={student} />)}</ol>
    </div>
  </details>;
}

function PathStep({ lesson, tone, shape, base, now, avatar, x, following, student }: {
  lesson: CourseLesson; tone: CasaTone; shape: number; base: string; now: boolean; avatar: { tone: CasaTone; shape: number }; x: number; following?: number; student: boolean;
}) {
  const lit = student && isLit(lesson);
  const locked = lesson.state === "locked";
  const detail = [lesson.kind === "lesson" ? "" : kindLabels[lesson.kind], lesson.duration_minutes ? `${lesson.duration_minutes} min` : "", lesson.is_required ? "" : "opcional"].filter(Boolean).join(", ");
  const content = <>
    <span className="path-house">
      <Casa tone={now ? avatar.tone : tone} shape={now ? avatar.shape : shape} lit={lit} dim={locked} />
      {now && <svg className="path-pin" viewBox="0 0 24 32" aria-hidden="true"><path d="M12 0C5.4 0 0 5.2 0 11.7 0 20.5 12 32 12 32s12-11.5 12-20.3C24 5.2 18.6 0 12 0z" fill="#E9635D" /><circle cx="12" cy="11.5" r="4.6" fill="#FFF" /></svg>}
    </span>
    <span className="min-w-0">
      {now && <span className="block text-sm font-bold text-[var(--accent-text)]">Você está aqui</span>}
      <span className="path-title">{lesson.title}</span>
      <span className="path-detail">{detail}{lesson.state === "awaiting_review" && ". Com o professor"}{lesson.status === "draft" && ". Rascunho"}</span>
      <span className="sr-only">{lesson.state === "completed" && student ? "Concluída" : locked ? "Fechada: conclua as etapas anteriores" : ""}</span>
    </span>
  </>;
  // A linha liga o centro desta casa ao da próxima: 1 unidade do desenho = 1 rem na largura menor.
  return <li className="path-step" data-now={now || undefined} style={{ "--x": x } as CSSProperties}>
    {following !== undefined && <svg className="path-line" data-walked={lit || undefined} viewBox="0 0 11 10" preserveAspectRatio="none" aria-hidden="true">
      <path d={`M${x + 2} 0 C${x + 2} 4 ${following + 2} 6 ${following + 2} 10`} fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray={lit ? undefined : "2 9"} strokeLinecap="round" vectorEffect="non-scaling-stroke" /></svg>}
    {locked ? <div className="path-link path-locked">{content}</div> : <Link href={`${base}/aulas/${lesson.id}`} className="path-link">{content}</Link>}
  </li>;
}

function CertificateStep({ track, userId }: { track: Course; userId: string }) {
  const { user } = useAuth();
  const { details } = useStudentDetails();
  const router = useRouter();
  const [state, setState] = useState<"idle" | "sending">("idle");
  const [failure, setFailure] = useState("");
  const issued = useQuery({ queryKey: ["account-certificates", userId], queryFn: () => listAccountCertificates(userId) });
  const existing = issued.data?.find((item) => item.trackId === track.id && !item.revoked);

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
  return <section className="night-panel lookout" id="certificado" aria-labelledby="certificado-titulo">
    <div className="min-w-0">
      <h2 id="certificado-titulo" className="display-2">{existing || track.ready ? "Você chegou ao alto do morro." : "Lá no alto, o seu certificado."}</h2>
      <p className="mt-4 max-w-[42ch] text-lg">{existing ? "Seu certificado já foi emitido. Guarde o PDF e compartilhe o link de conferência."
        : track.ready ? "Todas as etapas estão concluídas. Confira o nome antes de emitir, porque ele fica gravado no certificado."
          : `Quando as ${track.total} etapas obrigatórias estiverem concluídas, o certificado sai aqui com o seu nome.`}</p>
      {existing ? <Link href={`/app/aluno/certificados/${existing.id}`} className={buttonVariants({ size: "lg", className: "mt-6" })}>Abrir meu certificado</Link>
        : track.ready && <EcoButton size="lg" className="mt-6" disabled={state === "sending"} onClick={() => void issue()}>{state === "sending" ? "Emitindo…" : "Emitir meu certificado"}</EcoButton>}
      {failure && <p role="alert" className="mt-3 font-bold">{failure}</p>}
    </div>
    <div className="min-w-0">
      <p className="lookout-name">{existing?.holder ?? details?.full_name ?? user?.name}</p>
      {!existing && <p className="mt-3">{details === null ? <Link className="text-link" href="/app/mensagens?nova=1">Pedir correção do nome</Link> : <Link className="text-link" href="/app/perfil">Corrigir o nome no perfil</Link>}</p>}
    </div>
  </section>;
}
