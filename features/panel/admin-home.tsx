"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/features/auth/auth-provider";
import { loadAdminPanel, loadClassBoard, type AdminPanel, type PanelDay } from "@/lib/data/panels";
import { DayChart } from "./day-chart";
import { FirstSteps } from "./first-steps";
import { EventFeed } from "./event-feed";
import { count, duration, hoursText, num } from "./format";
import { ClassCard, HouseLegend } from "./house";
import { LiveStamp, PanelState, useLive } from "./live";
import "./panel.css";

type Measure = "active" | "minutes" | "lessons" | "new";
const measures: Record<Measure, { label: string; unit: [string, string] }> = {
  active: { label: "Alunos ativos", unit: ["aluno", "alunos"] },
  minutes: { label: "Tempo de estudo", unit: ["minuto", "minutos"] },
  lessons: { label: "Etapas concluídas", unit: ["etapa", "etapas"] },
  new: { label: "Alunos novos", unit: ["aluno", "alunos"] }
};

export function PeriodPicker({ days, onChange }: { days: number; onChange: (days: number) => void }) {
  return <label className="panel-period text-sm font-bold">Período
    <select value={days} onChange={(event) => onChange(Number(event.target.value))} className="field-control">
      <option value={7}>7 dias</option><option value={30}>30 dias</option><option value={90}>90 dias</option>
    </select></label>;
}

export function AdminHome() {
  const { user } = useAuth();
  const [days, setDays] = useState(30);
  const panel = useLive(["admin", days], () => loadAdminPanel(days));
  const board = useLive(["classes"], loadClassBoard);
  const rooms = (board.data ?? []).filter(({ status }) => status === "active" || status === "planned");
  return <div className="workspace-grid">
    <header className="workspace-intro">
      <div><h1 className="display-2">Visão geral</h1><p className="mt-2 text-[var(--muted)]">{user?.name ? `Olá, ${user.name.split(" ")[0]}. ` : ""}Veja o que pede atenção e como a formação está andando.</p></div>
      <LiveStamp query={panel} />
    </header>
    {!panel.data ? <PanelState query={panel} /> : <>
      <FirstSteps data={panel.data} />
      {panel.data.totals.students > 0 || Object.values(panel.data.queue).some(Boolean) ? <TodoList data={panel.data} /> : null}
      {(rooms.length > 0 || panel.data.totals.students > 0) && <section aria-labelledby="turmas-agora">
        <div className="panel-head"><h2 id="turmas-agora" className="text-section-title">Turmas</h2><Link href="/app/admin/turmas" className="inline-action">Organizar turmas</Link></div>
        {!board.data ? <PanelState query={board} /> : rooms.length ? <><HouseLegend /><ul className="class-street">{rooms.slice(0, 8).map((room) => <ClassCard key={room.id} room={room} href={`/app/admin/turmas/${room.id}`} />)}</ul>
          {rooms.length > 8 && <Link href="/app/admin/turmas" className="inline-action mt-3">Ver as {rooms.length} turmas</Link>}</>
          : <p className="panel-empty">Nenhuma turma aberta. A primeira abre sozinha quando um curso estiver publicado e um aluno entrar.</p>}
      </section>}
      {panel.data.totals.students > 0 && <Movement data={panel.data} days={days} onDays={setDays} />}
      <section aria-labelledby="acontecendo">
        <div className="panel-head"><h2 id="acontecendo" className="text-section-title">Acabou de acontecer</h2>
          <p className="text-[var(--muted)]">{count(panel.data.now.online, "pessoa na plataforma agora", "pessoas na plataforma agora")}{panel.data.now.studying > 0 && `, ${num(panel.data.now.studying)} em aula`}</p></div>
        <EventFeed events={panel.data.events} personHref={(id) => `/app/admin/usuarios/${id}`} />
      </section>
    </>}
  </div>;
}

function TodoList({ data }: { data: AdminPanel }) {
  const { queue } = data;
  const all = [
    { value: queue.approvals, one: "inscrição para analisar", many: "inscrições para analisar", help: "Professores, e crianças que esperam a conversa com o responsável.", href: "/app/admin/aprovacoes", action: "Analisar" },
    { value: queue.no_teacher, one: "turma sem professor", many: "turmas sem professor", help: "As dúvidas desses alunos chegam para a coordenação.", href: "/app/admin/turmas", action: "Escolher professor" },
    { value: queue.waiting, one: "aluno sem turma", many: "alunos sem turma", help: "Eles só veem o curso depois de entrar em uma turma.", href: "/app/admin/usuarios?ver=sem-turma", action: "Colocar em turma" },
    { value: queue.questions, one: "dúvida esperando resposta", many: "dúvidas esperando resposta", help: "Entre as enviadas a professores e à coordenação.", href: "/app/mensagens", action: "Ler mensagens" },
    { value: queue.late_reviews, one: "entrega parada há mais de 3 dias", many: "entregas paradas há mais de 3 dias", help: "O aluno pode estar esperando esta avaliação para seguir.", href: "/app/professor/avaliacoes", action: "Avaliar" },
    { value: queue.support, one: "aluno precisa de apoio", many: "alunos precisam de apoio", help: "Parou por 7 dias, não começou em 3 ou travou na prova.", href: "/app/admin/usuarios?ver=apoio", action: "Ver quem são" }
  ].filter(({ value }) => value > 0);
  return <section aria-labelledby="para-hoje">
    <h2 id="para-hoje" className="text-section-title">Para resolver</h2>
    {all.length ? <ul className="todo-list">{all.map((item) => <li key={item.one}><Link href={item.href}>
      <b className="todo-number" data-long={item.value > 999 || undefined}>{num(item.value)}</b><span className="min-w-0"><strong>{item.value === 1 ? item.one : item.many}</strong><small>{item.help}</small></span><span className="todo-action">{item.action}</span>
    </Link></li>)}</ul> : <p className="panel-empty">Tudo em dia. Novas inscrições, dúvidas e entregas aparecem aqui sozinhas.</p>}
  </section>;
}

export function compare(now: number, before: number, days: number) {
  if (!before) return now ? "Sem registro no período anterior" : "";
  const change = Math.round((now - before) / before * 100);
  return change === 0 ? `Igual aos ${days} dias anteriores` : `${Math.abs(change)}% ${change > 0 ? "a mais" : "a menos"} que nos ${days} dias anteriores`;
}

export function Movement({ data, days, onDays }: { data: AdminPanel; days: number; onDays: (days: number) => void }) {
  const [measure, setMeasure] = useState<Measure>("active");
  const { period } = data;
  const totals: Record<Measure, { value: string; note: string }> = {
    active: { value: num(period.active_students), note: compare(period.active_students, period.active_students_before, data.days) },
    minutes: { value: duration(period.study_seconds), note: compare(period.study_seconds, period.study_seconds_before, data.days) },
    lessons: { value: num(period.lessons), note: "" },
    new: { value: num(period.new_students), note: compare(period.new_students, period.new_students_before, data.days) }
  };
  const key: Record<Measure, keyof Omit<PanelDay, "day">> = { active: "active", minutes: "minutes", lessons: "lessons", new: "new" };
  return <section aria-labelledby="movimento">
    <div className="panel-head"><h2 id="movimento" className="text-section-title">Movimento</h2><PeriodPicker days={days} onChange={onDays} /></div>
    <div className="movement">
      <div className="movement-tabs" role="group" aria-label="Escolha o que ver no gráfico">{(Object.keys(measures) as Measure[]).map((item) => <button key={item} type="button" aria-pressed={item === measure} onClick={() => setMeasure(item)}>
        <span>{measures[item].label}</span><b>{totals[item].value}</b>{totals[item].note && <small>{totals[item].note}</small>}</button>)}</div>
      <DayChart days={data.series.map((day) => ({ day: day.day, value: Number(day[key[measure]]) }))} unit={measures[measure].unit} label={measures[measure].label} />
    </div>
    <dl className="fact-row">
      <div><dt>Progresso médio no curso</dt><dd>{data.totals.progress}%</dd></div>
      <div><dt>Aprovação nas provas</dt><dd>{period.exam_attempts ? `${Math.round(period.exam_passed / period.exam_attempts * 100)}%` : "Sem provas"}</dd></div>
      <div><dt>Primeira resposta a uma dúvida</dt><dd>{hoursText(period.reply_hours)}</dd></div>
      <div><dt>Certificados no período</dt><dd>{num(period.certificates)}</dd></div>
    </dl>
  </section>;
}
