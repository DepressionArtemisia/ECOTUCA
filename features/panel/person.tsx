"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, MessageCircle } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { EcoButton } from "@/components/brand/eco-button";
import { buttonVariants } from "@/components/ui/button";
import { isUuid } from "@/lib/data/course";
import { confirmGuardian, loadClassBoard, loadPerson, loadStudentDetails, moveStudent, placeStudent, setPersonAccess, setPersonRole, updatePerson, type PersonRecord, type PersonStep } from "@/lib/data/panels";
import { ActionNote } from "./action-note";
import { DayChart } from "./day-chart";
import { EventFeed } from "./event-feed";
import { ago, classStatusText, count, duration, fullDate, hoursText, num, percent, roleText, statusText, supportText, when } from "./format";
import { LiveStamp, PanelState, useLive } from "./live";
import { NoticeForm } from "./notice-form";
import { useAction } from "./use-action";
import "./panel.css";

export function PersonPage({ id, view }: { id: string; view: "admin" | "teacher" }) {
  const record = useLive(["person", id], () => isUuid(id) ? loadPerson(id) : Promise.resolve(null));
  const person = record.data;
  const admin = view === "admin";
  const back = admin ? "/app/admin/usuarios" : person?.class ? `/app/professor/turmas/${person.class.id}` : "/app/professor/turmas";
  return <div className="workspace-grid">
    <Link href={back} className="inline-action justify-self-start"><ArrowLeft size={17} aria-hidden="true" /> {admin ? "Todas as pessoas" : "Voltar para a turma"}</Link>
    {person === undefined || (person && record.isPlaceholderData) ? <PanelState query={record} /> : person === null ? <p className="panel-empty">Não encontramos esta pessoa.</p> : <>
      <header className="workspace-intro"><div>
        <h1 className="display-2 [overflow-wrap:anywhere]">{person.name}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-2"><Badge tone={person.role === "teacher" ? "blue" : "brown"}>{roleText[person.role]}</Badge>
          {person.status !== "approved" && <Badge tone="coral">{statusText[person.status]}</Badge>}
          {person.class?.support && <Badge tone="coral">{supportText[person.class.support]}</Badge>}
          {person.class?.certificate && <Badge tone="mint">Certificado emitido</Badge>}
          <span className="text-sm text-[var(--muted)]">{person.online ? "Na plataforma agora" : person.last_seen ? `Última visita ${ago(person.last_seen)}` : "Sem visitas registradas"}</span></div>
      </div><div className="flex flex-wrap items-center gap-3"><LiveStamp query={record} />
        {(person.role === "student" || (admin && person.role === "teacher")) && <Link href={`/app/mensagens?nova=1&para=${person.id}`} className={buttonVariants()}><MessageCircle size={17} aria-hidden="true" /> Escrever</Link>}</div></header>
      {admin && !person.role.includes("admin") && <a href="#controles" className="inline-action jump-link">Mudar turma, dados ou acesso</a>}
      <div className={admin ? "person-layout" : "workspace-grid"}>
        <div className="workspace-grid content-start">
          {person.role === "student" && <StudentWork person={person} admin={admin} />}
          {person.role === "teacher" && <TeacherWork person={person} />}
          <section aria-labelledby="historico"><h2 id="historico" className="text-section-title mb-3">Histórico</h2><EventFeed events={person.events} /></section>
        </div>
        {admin && !person.role.includes("admin") && <aside id="controles" className="workspace-grid content-start" aria-label="Controles"><Controls key={person.id} person={person} /></aside>}
      </div>
    </>}
  </div>;
}

function StudentWork({ person, admin }: { person: PersonRecord; admin: boolean }) {
  const room = person.class;
  if (!room) return <p className="panel-empty">{admin ? "Sem turma no momento. Escolha uma turma nos controles desta página para liberar o curso." : "Este aluno saiu da turma."}</p>;
  const exams = person.steps?.filter(({ kind, attempts }) => kind === "exam" && attempts > 0) ?? [];
  return <>
    <section aria-label="Resumo do percurso">
      <p className="mb-3">Na <Link className="text-link" href={`/app/${admin ? "admin" : "professor"}/turmas/${room.id}`}>{room.name}</Link> desde {fullDate.format(new Date(room.joined_at))}{room.teacher ? `, com ${room.teacher}` : ""}.</p>
      <dl className="fact-row">
        <div><dt>Etapas concluídas</dt><dd>{room.completed} de {room.total}</dd></div>
        <div><dt>Tempo de estudo</dt><dd>{duration(room.study_seconds)}</dd></div>
        <div><dt>Esperando avaliação</dt><dd>{num(room.awaiting)}</dd></div>
        <div><dt>Melhor nota em prova</dt><dd>{exams.length ? `${Math.max(...exams.map(({ score }) => Number(score ?? 0)))}%` : "Sem prova"}</dd></div>
      </dl>
      <Progress className="mt-4" value={percent(room.completed, room.total)} label="Progresso no curso" />
    </section>
    <section aria-labelledby="ritmo"><h2 id="ritmo" className="text-section-title mb-3">Ritmo nas últimas 4 semanas</h2>
      <DayChart days={(person.study ?? []).map(({ day, minutes }) => ({ day, value: Number(minutes) }))} unit={["minuto", "minutos"]} label="Minutos de estudo" /></section>
    <section aria-labelledby="percurso"><h2 id="percurso" className="text-section-title mb-3">Percurso no curso</h2><StepList steps={person.steps ?? []} /></section>
    <section aria-labelledby="respostas"><h2 id="respostas" className="text-section-title">Respostas escritas</h2>
      <p className="mb-3 mt-1 text-sm text-[var(--muted)]">As reflexões do diário são só do aluno e não aparecem aqui.</p>
      {person.answers?.length ? <ul className="answer-list">{person.answers.map((answer) => <li key={`${answer.title}:${answer.submitted_at}`}><details><summary>
        <span className="min-w-0"><strong>{answer.title}</strong><small>{answer.lesson}, {ago(answer.submitted_at)}</small></span>
        <Badge tone={answer.status === "approved" ? "mint" : answer.status === "submitted" ? "blue" : "coral"}>{answer.status === "approved" ? "Aprovada" : answer.status === "submitted" ? "Para avaliar" : "Em revisão"}</Badge></summary>
        <p className="mt-3 whitespace-pre-wrap [overflow-wrap:anywhere]">{answer.text}</p>{answer.feedback && <p className="mt-3 border-l-4 border-brand-yellow pl-3"><b>Devolutiva:</b> {answer.feedback}</p>}</details></li>)}</ul>
        : <p className="panel-empty">Nenhuma resposta escrita até agora.</p>}
    </section>
  </>;
}

const stepState = (step: PersonStep) => step.status === "completed" ? "Concluída" : step.status === "awaiting_review" ? "Com o professor" : step.status ? "Em andamento" : "Não abriu";

function StepList({ steps }: { steps: PersonStep[] }) {
  if (!steps.length) return <p className="panel-empty">A turma ainda não tem curso publicado.</p>;
  const modules = [...new Map(steps.map((step) => [step.module_id, step.module]))];
  const current = steps.find(({ status }) => status !== "completed" && status !== "awaiting_review")?.module_id;
  return <div>{modules.map(([id, title]) => {
    const list = steps.filter(({ module_id }) => module_id === id);
    const done = list.filter(({ status }) => status === "completed").length;
    return <details key={id} className="step-module" open={id === current || undefined}><summary><strong>{title}</strong><span>{done} de {list.length}</span></summary>
      <ul>{list.map((step) => <li key={step.id} data-state={step.status ?? "none"}><i aria-hidden="true" /><span className="min-w-0">{step.title}
        {step.kind === "exam" && step.attempts > 0 && <small>{count(step.attempts, "tentativa", "tentativas")}, melhor nota {Number(step.score)}%</small>}</span>
        <span className="step-note">{stepState(step)}{step.minutes ? `, ${num(Number(step.minutes))} min` : ""}</span></li>)}</ul></details>;
  })}</div>;
}

function TeacherWork({ person }: { person: PersonRecord }) {
  const work = person.work!;
  return <>
    <section aria-label="Trabalho com as turmas"><dl className="fact-row">
      <div><dt>Entregas avaliadas</dt><dd>{num(work.reviews_done)}</dd></div>
      <div><dt>Entregas esperando</dt><dd>{num(work.reviews_waiting)}</dd></div>
      <div><dt>Tempo para avaliar</dt><dd>{hoursText(work.review_hours)}</dd></div>
      <div><dt>Dúvidas esperando</dt><dd>{num(work.questions_waiting)}</dd></div>
      <div><dt>Tempo para responder</dt><dd>{hoursText(work.reply_hours)}</dd></div>
      <div><dt>Mensagens enviadas</dt><dd>{num(work.messages)}</dd></div>
    </dl></section>
    <section aria-labelledby="turmas-dele"><h2 id="turmas-dele" className="text-section-title mb-3">Turmas</h2>
      {person.classes?.length ? <ul className="plain-list">{person.classes.map((room) => <li key={room.id}><Link href={`/app/admin/turmas/${room.id}`}><strong>{room.name}</strong><span>{room.students} de {room.capacity} vagas, {classStatusText[room.status].toLowerCase()}</span></Link></li>)}</ul>
        : <p className="panel-empty">Nenhuma turma com este professor. Abra uma turma para escolher quem acompanha.</p>}</section>
  </>;
}

function Controls({ person }: { person: PersonRecord }) {
  return <>
    {person.role === "student" && <MoveClass person={person} />}
    {person.role === "student" && <Registration person={person} />}
    <EditData person={person} />
    {person.status !== "pending" && <Access person={person} />}
    {person.status === "pending" && <p className="panel-empty">Cadastro pendente. <Link className="text-link" href="/app/admin/aprovacoes">Abrir aprovações</Link></p>}
    {person.status === "approved" && <NoticeForm targets={[{ value: `person:${person.id}`, label: person.name }]} title="Avisar esta pessoa" />}
  </>;
}

function MoveClass({ person }: { person: PersonRecord }) {
  const board = useLive(["classes"], loadClassBoard, 20);
  const { busy, note, run } = useAction();
  const open = (board.data ?? []).filter(({ status, id }) => (status === "active" || status === "planned") && id !== person.class?.id);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const target = String(new FormData(event.currentTarget).get("room"));
    if (target === "auto") void run(() => placeStudent(person.id), "Aluno colocado em uma turma com vaga.");
    else void run(() => moveStudent(person.id, target === "none" ? null : target), target === "none" ? "O aluno saiu da turma. O progresso fica guardado." : "Aluno mudou de turma. As dúvidas dele seguem para o novo professor.");
  }
  if (person.status !== "approved") return null;
  return <form method="post" onSubmit={submit} className="brand-card space-y-3 p-5"><h2 className="text-card-title">{person.class ? "Mudar de turma" : "Colocar em uma turma"}</h2>
    <label className="block text-sm font-bold">{person.class ? `Hoje na ${person.class.name}` : "Turma"}<select name="room" required defaultValue={person.class ? "" : "auto"} className="field-control mt-1 w-full">
      {person.class && <option value="" disabled>Escolha a nova turma</option>}
      {!person.class && <option value="auto">Primeira turma com vaga</option>}
      {open.map((room) => <option key={room.id} value={room.id} disabled={room.students.length >= room.capacity}>{room.name} ({room.students.length >= room.capacity ? "cheia" : count(room.capacity - room.students.length, "vaga", "vagas")})</option>)}
      {person.class && <option value="none">Tirar da turma</option>}
    </select></label>
    <EcoButton type="submit" disabled={busy || !board.data}>{busy ? "Salvando…" : person.class ? "Mudar turma" : "Colocar na turma"}</EcoButton><ActionNote note={note} /></form>;
}

const detailNames: [string, string][] = [["preferred_name", "Como quer ser chamado"], ["city", "Cidade"], ["bond", "Ligação com o território"], ["education_level", "Escolaridade"], ["interests", "Interesses"],
  ["availability", "Horários"], ["device", "Como acessa"], ["accessibility", "Acessibilidade"], ["guardian_name", "Responsável"], ["guardian_phone", "Telefone do responsável"], ["guardian_email", "E-mail do responsável"]];

function Registration({ person }: { person: PersonRecord }) {
  const details = useQuery({ queryKey: ["panel", "details", person.id], queryFn: () => loadStudentDetails(person.id) });
  const { busy, note, run } = useAction();
  const rows = detailNames.flatMap(([key, label]) => { const value = details.data?.[key as keyof typeof details.data]; const text = Array.isArray(value) ? value.join(", ") : value; return text ? [[label, text]] : []; });
  const guardian = Boolean(details.data?.guardian_name && !details.data.guardian_confirmed_at);
  if (!rows.length && !person.application) return null;
  return <section className="brand-card p-5"><h2 className="text-card-title">Cadastro</h2>
    {guardian && <div className="mt-3"><Badge tone="coral">Responsável a confirmar</Badge><p className="my-2 text-sm">{person.status === "pending" ? "Fale com a pessoa responsável antes de confirmar. A confirmação libera o curso." : "O aluno já pode estudar. Confirme depois de falar com a pessoa responsável, para deixar registrado."}</p>
      <EcoButton disabled={busy} onClick={() => void run(() => confirmGuardian(person.id), "Autorização do responsável registrada.")}>Já falei com o responsável</EcoButton></div>}
    {rows.length > 0 && <dl className="detail-list">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
    {person.application && <p className="mt-3 text-sm text-[var(--muted)]">Inscrição pelo site em {when(person.application.submitted_at)}.{person.application.note ? ` ${person.application.note}` : ""}</p>}
    <ActionNote note={note} /></section>;
}

function EditData({ person }: { person: PersonRecord }) {
  const { busy, note, run } = useAction();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const text = (name: string) => String(fields.get(name) ?? "").trim();
    void run(() => updatePerson(person.id, { name: text("name"), phone: text("phone"), neighborhood: text("neighborhood"), birth: text("birth") }), "Dados salvos.");
  }
  const key = [person.name, person.phone, person.neighborhood, person.birth_date].join("|");
  return <form key={key} method="post" onSubmit={submit} className="brand-card space-y-3 p-5"><h2 className="text-card-title">Dados</h2>
    <p className="text-sm [overflow-wrap:anywhere]">{person.email}</p>
    <label className="block text-sm font-bold">Nome completo (sai no certificado)<input name="name" required minLength={3} maxLength={160} defaultValue={person.name} className="field-control mt-1 w-full" /></label>
    <label className="block text-sm font-bold">Telefone<input name="phone" type="tel" maxLength={40} defaultValue={person.phone ?? ""} className="field-control mt-1 w-full" /></label>
    <label className="block text-sm font-bold">Bairro ou comunidade<input name="neighborhood" maxLength={160} defaultValue={person.neighborhood ?? ""} className="field-control mt-1 w-full" /></label>
    <label className="block text-sm font-bold">Nascimento<input name="birth" type="date" defaultValue={person.birth_date ?? ""} className="field-control mt-1 w-full" /></label>
    <EcoButton type="submit" variant="outline" disabled={busy}>{busy ? "Salvando…" : "Salvar dados"}</EcoButton><ActionNote note={note} /></form>;
}

function Access({ person }: { person: PersonRecord }) {
  const { busy, note, run } = useAction();
  const [confirming, setConfirming] = useState<"suspended" | "inactive" | null>(null);
  const [role, setRole] = useState<string>(person.role);
  const change = (status: "approved" | "suspended" | "inactive", success: string) => run(() => setPersonAccess(person.id, status), success).then(() => setConfirming(null));
  return <section className="brand-card space-y-4 p-5"><h2 className="text-card-title">Acesso</h2>
    {person.status !== "approved" ? <EcoButton disabled={busy} onClick={() => void change("approved", "Acesso liberado.")}>Liberar acesso</EcoButton>
      : confirming ? <div><p className="font-bold">{confirming === "suspended" ? "A pessoa sai da plataforma em poucos segundos. O progresso fica guardado." : "Use para quem deixou a formação. O histórico fica guardado."}</p>
        <div className="mt-3 flex flex-wrap gap-2"><EcoButton variant="coral" disabled={busy} onClick={() => void change(confirming, confirming === "suspended" ? "Acesso suspenso." : "Pessoa marcada como inativa.")}>{confirming === "suspended" ? "Suspender agora" : "Marcar como inativa"}</EcoButton>
          <EcoButton variant="outline" onClick={() => setConfirming(null)}>Cancelar</EcoButton></div></div>
        : <div className="flex flex-wrap gap-2"><EcoButton variant="outline" onClick={() => setConfirming("suspended")}>Suspender acesso</EcoButton><EcoButton variant="outline" onClick={() => setConfirming("inactive")}>Marcar como inativa</EcoButton></div>}
    <form method="post" onSubmit={(event) => { event.preventDefault(); void run(() => setPersonRole(person.id, role), "Perfil alterado."); }} className="space-y-2 border-t border-[var(--border-soft)] pt-4">
      <label className="block text-sm font-bold">Perfil<select value={role} onChange={(event) => setRole(event.target.value)} className="field-control mt-1 w-full"><option value="student">Aluno</option><option value="teacher">Professor</option><option value="guide">Guia</option><option value="tourist">Visitante</option></select></label>
      {role !== person.role && <><p className="text-sm">{person.role === "student" ? "O aluno sai da turma e passa a ver outro painel." : person.role === "teacher" ? "As turmas deste professor ficam sem acompanhamento." : "A pessoa passa a ver outro painel."}</p>
        <EcoButton type="submit" variant="outline" disabled={busy}>Mudar perfil</EcoButton></>}
    </form><ActionNote note={note} /></section>;
}
