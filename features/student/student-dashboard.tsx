"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import type { CSSProperties } from "react";
import { Casa, casaFills } from "@/components/brand/casa";
import { HouseRow } from "@/components/brand/house-row";
import { MorroNoite } from "@/components/brand/morro-noite";
import { buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/features/auth/auth-provider";
import { CourseworkState } from "@/features/coursework/coursework-state";
import { listAccountCertificates, listAccountNotices } from "@/lib/data/account-records";
import { loadCourses, type Course } from "@/lib/data/course";
import { exampleCourses } from "@/lib/data/example-course";
import { isLit, lessonsOf, moduleName, moduleTone, nextLesson, toneInk } from "@/lib/course-path";
import { FirstSteps } from "./first-steps";
import { useMyClass, useStudentDetails } from "./use-student";

export function StudentDashboard() {
  const { user, loading } = useAuth();
  const { details, needsFirstSteps, firstName, query } = useStudentDetails();
  const real = user?.source === "supabase" ? user.id : undefined;
  const courses = useQuery({ queryKey: ["courses", user?.id], enabled: Boolean(user), queryFn: async () => real ? loadCourses(real) : exampleCourses() });

  if (loading || !user || courses.isPending || (query.isLoading && real)) return <DashboardSkeleton />;
  if (courses.isError) return <CourseworkState pending={false} retry={() => void courses.refetch()} />;

  if (needsFirstSteps && details) return <div className="workspace-grid">
    <header className="night-panel hill-hero">
      <div className="hill-hero-copy"><h1>Que bom ter você aqui, {firstName}.</h1><p className="mt-4 max-w-[36ch] text-lg">Responda três perguntas rápidas e a trilha se abre.</p></div>
      <MorroNoite total={95} lit={0} className="hill-hero-art hidden sm:block" />
    </header>
    <FirstSteps details={details} />
  </div>;

  // A trilha em andamento abre o painel. As outras ficam na lista.
  const course = courses.data.find((item) => nextLesson(item) && item.completed > 0) ?? courses.data.find(nextLesson) ?? courses.data[0];
  if (!course) return <WaitingForCourse name={firstName} />;
  const others = courses.data.filter((item) => item.id !== course.id);
  return <div className="workspace-grid">
    <Hero course={course} name={firstName} />
    <StretchNow course={course} />
    <div className="grid gap-x-12 gap-y-9 pt-3 md:grid-cols-2 xl:grid-cols-3">
      <ClassNote />
      <Notices userId={real} />
      <CertificateNote userId={real} course={course} name={details?.full_name ?? user.name} />
    </div>
    {others.length > 0 && <section aria-labelledby="outras-trilhas">
      <h2 id="outras-trilhas" className="text-card-title">Outras trilhas</h2>
      <ul className="mt-3 divide-y divide-[var(--border-soft)]">{others.map((item) => <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-x-6 py-3">
        <Link href={`/app/aluno/trilhas/${item.id}`} className="text-link text-lg">{item.title}</Link><span className="text-[var(--muted)]">{item.completed} de {item.total} etapas</span></li>)}</ul>
    </section>}
    {!real && <p className="text-sm text-[var(--muted)]">Prévia com conteúdo de exemplo. Com a conta conectada, esta tela mostra a sua trilha.</p>}
  </div>;
}

function Hero({ course, name }: { course: Course; name: string }) {
  const lessons = lessonsOf(course);
  const lit = lessons.filter(isLit).length;
  const left = lessons.length - lit;
  const next = nextLesson(course);
  return <header className="night-panel hill-hero">
    <div className="hill-hero-copy">
      <h1>{lit ? `Oi, ${name}.` : `Vamos subir, ${name}?`}</h1>
      <p className="mt-4 text-lg">{course.ready ? `Você terminou o curso.${left ? ` Ainda dá para acender ${left === 1 ? "1 casa opcional" : `${left} casas opcionais`}.` : " Todas as casas estão acesas."}` : lit ? `Você já acendeu ${lit} ${lit === 1 ? "casa" : "casas"} do morro. ${left === 1 ? "Falta 1." : left ? `Faltam ${left}.` : "Todas!"}` : "Cada etapa que você conclui acende uma casa. Comece pela primeira."}</p>
      {next && !course.ready ? <div className="hill-next">
        <strong>{next.title}</strong>
        <span className="mt-1 block opacity-85">{next.duration_minutes ? `Cerca de ${next.duration_minutes} minutos` : "Próxima etapa"}</span>
        <Link href={`/app/aluno/aulas/${next.id}`} className={buttonVariants({ size: "lg", className: "mt-4" })}>{lit ? "Continuar daqui" : "Acender a primeira casa"}</Link>
      </div> : <div className="hill-next">
        <strong>{course.ready ? "Você chegou ao alto do morro." : "Tudo entregue. Falta o retorno do professor."}</strong>
        <Link href={`/app/aluno/trilhas/${course.id}${course.ready ? "#certificado" : ""}`} className={buttonVariants({ size: "lg", className: "mt-4" })}>{course.ready ? "Ver meu certificado" : "Ver a trilha"}</Link>
        {next && <Link href={`/app/aluno/aulas/${next.id}`} className="mt-4 block underline underline-offset-4">Etapa opcional: {next.title}</Link>}
      </div>}
    </div>
    <MorroNoite total={lessons.length} lit={lit} className="hill-hero-art" label={`${lit} de ${lessons.length} casas acesas no morro`} />
  </header>;
}

function StretchNow({ course }: { course: Course }) {
  const next = nextLesson(course);
  const index = Math.max(0, course.modules.findIndex((module) => module.lessons.some(({ id }) => id === next?.id)));
  const stretch = course.modules[index];
  if (!stretch || !next || course.ready) return null;
  const tone = moduleTone(index);
  return <section className="stretch-now" style={{ "--tone": casaFills[tone], "--tone-ink": toneInk[tone] } as CSSProperties} aria-labelledby="trecho-atual">
    <div className="min-w-0">
      <p className="font-bold">{moduleName(course, index)}</p>
      <h2 id="trecho-atual" className="text-section-title">{stretch.title}</h2>
      {stretch.description && <p className="mt-2 max-w-[48ch] text-lg">{stretch.description}</p>}
      <Link href={`/app/aluno/trilhas/${course.id}`} className="text-link mt-3 inline-block">Ver a trilha inteira</Link>
    </div>
    <HouseRow module={stretch} index={index} tone={tone === "blue" ? "yellow" : tone} />
  </section>;
}

function ClassNote() {
  const room = useMyClass().data;
  const teacher = room?.teachers.map(({ name }) => name).join(" e ");
  return <section aria-labelledby="sua-turma">
    <h2 id="sua-turma" className="text-card-title">{room?.cohort ?? "Sua turma"}</h2>
    {room?.state === "placed" ? <>
      <p className="mt-2 max-w-[40ch] text-lg">{teacher ? `Quem acompanha você é ${teacher}.` : "O professor da turma ainda vai ser escolhido. Enquanto isso, a coordenação responde."}{room.classmates > 0 && ` Você estuda com mais ${room.classmates} ${room.classmates === 1 ? "pessoa" : "pessoas"}.`}</p>
      <Link href="/app/mensagens?nova=1" className="text-link mt-3 inline-block">{teacher ? "Mandar uma dúvida" : "Falar com a coordenação"}</Link>
    </> : <>
      <p className="mt-2 max-w-[40ch] text-lg">{room?.state === "waiting" ? "A coordenação está montando a sua turma. Você recebe um aviso quando ela estiver pronta." : "Tire dúvidas das aulas com o professor ou fale com a coordenação."}</p>
      <Link href="/app/mensagens?nova=1" className="text-link mt-3 inline-block">Mandar mensagem</Link>
    </>}
  </section>;
}

function Notices({ userId }: { userId?: string }) {
  const notices = useQuery({ queryKey: ["account-notices", userId], enabled: Boolean(userId), queryFn: () => listAccountNotices(userId!) }).data ?? [];
  return <section aria-labelledby="avisos">
    <h2 id="avisos" className="text-card-title">Avisos</h2>
    {notices.length ? <ul className="mt-2 grid gap-2.5 text-lg">{notices.slice(0, 3).map((notice) => <li key={notice.id} className={notice.read_at ? "text-[var(--muted)]" : "font-bold"}>
      {notice.href?.startsWith("/app/") ? <Link href={notice.href} className="hover:underline">{notice.title}</Link> : notice.title}</li>)}</ul>
      : <p className="mt-2 max-w-[40ch] text-lg">Nada novo. Os recados do professor e da coordenação chegam aqui.</p>}
    {notices.length > 0 && <Link href="/app/notificacoes" className="text-link mt-3 inline-block">Ver todos</Link>}
  </section>;
}

function CertificateNote({ userId, course, name }: { userId?: string; course: Course; name: string }) {
  const issued = useQuery({ queryKey: ["account-certificates", userId], enabled: Boolean(userId), queryFn: () => listAccountCertificates(userId!) }).data?.find((item) => !item.revoked);
  return <section aria-labelledby="seu-certificado">
    <h2 id="seu-certificado" className="text-card-title">Certificado</h2>
    <p className="mt-2 max-w-[40ch] text-lg">{issued ? "O seu já está pronto, com código para qualquer pessoa conferir." : <>No fim da trilha, ele sai com o nome <b className="[overflow-wrap:anywhere]">{name}</b>.</>}</p>
    <Link href={issued ? `/app/aluno/certificados/${issued.id}` : userId ? "/app/perfil" : `/app/aluno/trilhas/${course.id}`} className="text-link mt-3 inline-block">{issued ? "Abrir certificado" : "Conferir meu nome"}</Link>
  </section>;
}

function WaitingForCourse({ name }: { name: string }) {
  return <div className="workspace-grid">
    <header className="night-panel hill-hero">
      <div className="hill-hero-copy"><h1>Oi, {name}.</h1>
        <p className="mt-4 max-w-[38ch] text-lg">A sua turma está sendo montada pela coordenação. Assim que ela ficar pronta, a primeira etapa aparece aqui.</p>
        <Link href="/app/mensagens?nova=1" className={buttonVariants({ size: "lg", className: "mt-6" })}>Falar com a coordenação</Link></div>
      <MorroNoite total={95} lit={0} className="hill-hero-art" />
    </header>
  </div>;
}

function DashboardSkeleton() {
  return <div className="workspace-grid" role="status"><span className="sr-only">Carregando seu painel…</span>
    <div className="night-panel grid min-h-[24rem] place-items-center"><Casa tone="yellow" shape={1} lit className="w-20" /></div></div>;
}
