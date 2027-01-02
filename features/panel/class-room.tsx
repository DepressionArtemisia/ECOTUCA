"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ClassAssignments } from "./class-assignments";
import { loadClassBoard, loadCourseSteps, type ClassStudent } from "@/lib/data/panels";
import { ClassForm } from "./classes";
import { CoursePath } from "./course-path";
import { ago, classStatusText, count, duration, num, percent, supportText } from "./format";
import { House, HouseLegend } from "./house";
import { LiveStamp, PanelState, useLive } from "./live";
import { NoticeForm } from "./notice-form";
import { SentNotices } from "./sent-notices";
import "./panel.css";

const sorts: Record<string, { label: string; by: (a: ClassStudent, b: ClassStudent) => number }> = {
  apoio: { label: "Quem precisa de apoio", by: (a, b) => Number(Boolean(b.support)) - Number(Boolean(a.support)) || a.name.localeCompare(b.name, "pt-BR") },
  nome: { label: "Nome", by: (a, b) => a.name.localeCompare(b.name, "pt-BR") },
  progresso: { label: "Maior progresso", by: (a, b) => b.completed - a.completed },
  atividade: { label: "Última atividade", by: (a, b) => (b.last_activity ?? "").localeCompare(a.last_activity ?? "") }
};

export function ClassRoomPage({ id, view }: { id: string; view: "admin" | "teacher" }) {
  const admin = view === "admin";
  const board = useLive(["classes"], loadClassBoard);
  const room = board.data?.find((item) => item.id === id);
  const steps = useLive(["steps", id], () => loadCourseSteps(id), 30);
  const [sort, setSort] = useState("apoio");
  const personHref = (student: string) => admin ? `/app/admin/usuarios/${student}` : `/app/professor/alunos/${student}`;
  const back = admin ? "/app/admin/turmas" : "/app/professor/turmas";
  if (!board.data) return <PanelState query={board} />;
  if (!room) return <p className="panel-empty">Turma não encontrada. <Link href={back} className="text-link">Ver as turmas</Link></p>;
  return <div className="workspace-grid">
    <Link href={back} className="inline-action justify-self-start"><ArrowLeft size={17} aria-hidden="true" /> Todas as turmas</Link>
    <header className="workspace-intro"><div><h1 className="display-2 [overflow-wrap:anywhere]">{room.name}</h1>
      <p className="mt-2 text-[var(--muted)]">{[room.teacher ? `Com ${room.teacher.name}` : "Sem professor", room.track ?? "Sem curso", classStatusText[room.status]].join(". ")}.</p></div><LiveStamp query={board} /></header>
    <section className="room-hero" aria-label="Vagas da turma">
      <House room={room} studentHref={personHref} />
      <div className="min-w-0"><p className="room-seats"><b>{room.students.length}</b> de {room.capacity} vagas</p>
        <p className="mb-4 max-w-[42ch]">{room.intake_open ? room.students.length < room.capacity ? "Aluno novo entra aqui sozinho enquanto houver vaga." : "Turma cheia. Aluno novo entra em outra." : "Fechada para entrada automática."} Toque em uma janela para abrir a ficha.</p>
        <HouseLegend />
        <dl className="fact-row mt-5"><div><dt>Progresso médio</dt><dd>{room.progress}%</dd></div><div><dt>Dúvidas sem resposta</dt><dd>{num(room.questions)}</dd></div><div><dt>Entregas para avaliar</dt><dd>{num(room.reviews)}</dd></div></dl>
        {(room.questions > 0 || room.reviews > 0) && <p className="mt-3 flex flex-wrap gap-x-5">{room.questions > 0 && <Link className="inline-action underline" href="/app/mensagens">Responder dúvidas</Link>}{room.reviews > 0 && <Link className="inline-action underline" href="/app/professor/avaliacoes">Avaliar entregas</Link>}</p>}
      </div>
    </section>
    <a href="#controles" className="inline-action jump-link">{admin ? "Mudar professor, limite ou enviar aviso" : "Enviar aviso ou criar atividade"}</a>
    <div className="person-layout">
      <div className="workspace-grid content-start">
        <section aria-labelledby="alunos"><div className="panel-head"><h2 id="alunos" className="text-section-title">Alunos</h2>
          <label className="panel-period text-sm font-bold">Ordem<select value={sort} onChange={(event) => setSort(event.target.value)} className="field-control">{Object.entries(sorts).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}</select></label></div>
          {room.students.length ? <ul className="people-list" data-compact="">{[...room.students].sort(sorts[sort].by).map((student) => <li key={student.id}><Link href={personHref(student.id)}>
            <div className="min-w-0"><p className="person-name">{student.name}</p><p className="person-mail">{student.last_activity ? `Última atividade ${ago(student.last_activity)}` : `Entrou ${ago(student.joined_at)}`}</p></div>
            <div className="person-tags">{student.support && <Badge tone="coral">{supportText[student.support]}</Badge>}{student.awaiting > 0 && <Badge tone="blue">{student.awaiting} para avaliar</Badge>}{student.certificate && <Badge tone="mint">Certificado emitido</Badge>}</div>
            <div className="person-progress"><Progress value={percent(student.completed, student.total)} label={`Progresso de ${student.name}`} /><span>{student.completed} de {student.total} etapas, {duration(student.study_seconds)}</span></div>
          </Link></li>)}</ul> : <p className="panel-empty">{admin ? "Nenhum aluno por enquanto. Eles entram sozinhos, e você também pode mudar alguém para cá na ficha da pessoa." : "Nenhum aluno por enquanto. Eles aparecem aqui assim que entrarem."}</p>}
        </section>
        <section aria-labelledby="caminho"><h2 id="caminho" className="text-section-title">Caminho da turma</h2><p className="mb-3 mt-1 text-[var(--muted)]">Quantos alunos já passaram por cada etapa.</p>
          {!steps.data ? <PanelState query={steps} /> : <CoursePath data={steps.data} />}</section>
      </div>
      <aside id="controles" className="workspace-grid content-start" aria-label={admin ? "Controles da turma" : "Ações da turma"}>
        {admin && <ClassForm room={room} />}
        {room.students.length > 0 && <NoticeForm targets={[{ value: `cohort:${room.id}`, label: room.name }]} title={`Avisar ${count(room.students.length, "aluno", "alunos")}`} />}
        <SentNotices cohort={room.id} />
        <ClassAssignments cohort={room.id} open={room.status === "active"} />
      </aside>
    </div>
  </div>;
}
