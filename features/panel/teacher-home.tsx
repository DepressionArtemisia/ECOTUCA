"use client";

import Link from "next/link";
import { useAuth } from "@/features/auth/auth-provider";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { loadTeacherOverview } from "@/lib/data/teacher-overview";
import { listOpenQuestions, loadClassBoard } from "@/lib/data/panels";
import { ago, count, num, supportText } from "./format";
import { ClassCard, HouseLegend } from "./house";
import { LiveStamp, PanelState, useLive } from "./live";
import "./panel.css";

async function loadReviewQueue() {
  const overview = await loadTeacherOverview();
  if (overview.state !== "ready") throw new Error("Fila indisponível");
  return overview.queue;
}

export function TeacherHome() {
  const { user } = useAuth();
  const board = useLive(["classes"], loadClassBoard);
  const questions = useLive(["questions"], listOpenQuestions);
  const reviews = useLive(["reviews"], loadReviewQueue, 20);
  const rooms = (board.data ?? []).filter(({ status }) => status === "active" || status === "planned");
  // A fila traz até 50 entregas; o total certo vem das turmas.
  const pending = Math.max(reviews.data?.length ?? 0, rooms.reduce((sum, room) => sum + room.reviews, 0));
  const help = rooms.flatMap((room) => room.students.filter(({ support }) => support).map((student) => ({ ...student, room: room.name })));
  return <div className="workspace-grid">
    <header className="workspace-intro"><div><h1 className="display-2">{user?.name ? `Olá, ${user.name.split(" ")[0]}` : "Suas turmas"}</h1><p className="mt-2 text-[var(--muted)]">Comece pelas dúvidas: quem perguntou pode estar parado esperando você.</p></div><LiveStamp query={board} /></header>
    {!board.data ? <PanelState query={board} /> : !rooms.length ? <p className="panel-empty">Você ainda não tem turma. Assim que a coordenação ligar uma turma ao seu nome, ela aparece aqui sem precisar recarregar.</p> : <>
      <div className="teacher-today">
        <section aria-labelledby="duvidas"><div className="panel-head"><h2 id="duvidas" className="text-section-title">Dúvidas</h2>{questions.data && <b className="text-lg">{num(questions.data.length)}</b>}</div>
          {!questions.data ? <PanelState query={questions} /> : questions.data.length ? <ul className="question-list">{questions.data.slice(0, 5).map((item) => <li key={item.id}><Link href={`/app/mensagens?conversa=${item.id}`}>
            <p className="font-bold">{item.subject}</p><p className="question-body">{item.body}</p><small>{[item.member, item.cohort, item.lesson].filter(Boolean).join(", ")}, {ago(item.asked_at)}</small></Link></li>)}</ul>
            : <p className="panel-empty">Nenhuma dúvida esperando você.</p>}
          {(questions.data?.length ?? 0) > 5 && <Link href="/app/mensagens" className="inline-action mt-2">Ver todas</Link>}</section>
        <section aria-labelledby="entregas"><div className="panel-head"><h2 id="entregas" className="text-section-title">Entregas</h2>{reviews.data && <b className="text-lg">{num(pending)}</b>}</div>
          {!reviews.data ? <PanelState query={reviews} /> : reviews.data.length ? <><ul className="plain-list">{reviews.data.slice(0, 5).map((item) => <li key={item.id}><Link href="/app/professor/avaliacoes"><strong>{item.assignment}</strong><span>{item.student}, {ago(item.submitted_at)}</span></Link></li>)}</ul>
            <Link href="/app/professor/avaliacoes" className={buttonVariants({ className: "mt-4" })}>Avaliar {count(pending, "entrega", "entregas")}</Link></> : <p className="panel-empty">Nenhuma entrega para avaliar.</p>}</section>
      </div>
      <section aria-labelledby="minhas"><h2 id="minhas" className="text-section-title mb-2">Suas turmas</h2><HouseLegend /><ul className="class-street">{rooms.map((room) => <ClassCard key={room.id} room={room} href={`/app/professor/turmas/${room.id}`} />)}</ul></section>
      {help.length > 0 && <section aria-labelledby="apoio"><h2 id="apoio" className="text-section-title">Uma mensagem sua pode ajudar</h2><p className="mb-3 mt-1 text-[var(--muted)]">Alunos que pararam por 7 dias, não começaram em 3 ou travaram na prova.</p>
        <ul className="people-list" data-compact="">{help.slice(0, 8).map((student) => <li key={student.id}><div className="people-row"><Link href={`/app/professor/alunos/${student.id}`} className="min-w-0"><p className="person-name">{student.name}</p><p className="person-mail">{student.room}, {student.last_activity ? `última atividade ${ago(student.last_activity)}` : `entrou ${ago(student.joined_at)}`}</p></Link>
          <div className="person-tags"><Badge tone="coral">{supportText[student.support!]}</Badge></div><Link href={`/app/mensagens?nova=1&para=${student.id}`} className="inline-action underline">Escrever</Link></div></li>)}</ul></section>}
    </>}
  </div>;
}

export function TeacherClasses() {
  const board = useLive(["classes"], loadClassBoard);
  return <div className="workspace-grid"><header className="workspace-intro"><div><h1 className="display-2">Turmas</h1><p className="mt-2 text-[var(--muted)]">Cada janela é um aluno. Abra a turma para ver o percurso, avisar todos ou criar uma atividade.</p></div><LiveStamp query={board} /></header>
    {!board.data ? <PanelState query={board} /> : board.data.length ? <section aria-label="Suas turmas"><HouseLegend /><ul className="class-street">{board.data.map((room) => <ClassCard key={room.id} room={room} href={`/app/professor/turmas/${room.id}`} />)}</ul></section>
      : <p className="panel-empty">Você ainda não tem turma. Fale com a coordenação se esperava ver uma aqui.</p>}</div>;
}
