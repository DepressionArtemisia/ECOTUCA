"use client";

import Link from "next/link";
import type { ClassBoard, ClassStudent } from "@/lib/data/panels";
import { ago, count, initials, supportText } from "./format";

export type Light = "done" | "on" | "off" | "help";
export const lightText: Record<Light, string> = { on: "Estudando", off: "Sem estudo na semana", help: "Precisa de apoio", done: "Concluiu o curso" };

export function lightOf(student: ClassStudent): Light {
  if (student.certificate || (student.total > 0 && student.completed >= student.total)) return "done";
  if (student.support) return "help";
  return student.last_activity && Date.now() - Date.parse(student.last_activity) < 7 * 86400000 ? "on" : "off";
}

const walls = ["coral", "blue", "orange", "mint", "yellow", "brown"] as const;
// A cor vem do id, então a turma continua com a mesma casa quando a lista muda.
export const wallOf = (id: string) => walls[[...id].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7) % walls.length];

// A turma é uma casa do morro: cada janela é uma vaga, acesa por quem está estudando.
export function House({ room, studentHref }: { room: ClassBoard; studentHref?: (id: string) => string }) {
  const empty = Math.max(0, room.capacity - room.students.length);
  const order: Light[] = ["done", "on", "off", "help"];
  const people = [...room.students].sort((a, b) => order.indexOf(lightOf(a)) - order.indexOf(lightOf(b)) || a.name.localeCompare(b.name, "pt-BR"));
  const windows = <>
    {people.map((student) => {
      const light = lightOf(student);
      const title = `${student.name}: ${student.support ? supportText[student.support] : lightText[light]}, ${student.completed} de ${student.total} etapas, última atividade ${ago(student.last_activity, "ainda não houve")}`;
      return studentHref ? <li key={student.id}><Link href={studentHref(student.id)} className="house-window" data-light={light} title={title} aria-label={title}>{initials(student.name)}</Link></li>
        : <i key={student.id} className="house-window" data-light={light} />;
    })}
    {Array.from({ length: Math.min(empty, 120) }, (_, index) => studentHref ? <li key={`v${index}`} aria-hidden="true"><i className="house-window" data-light="empty" /></li>
      : <i key={`v${index}`} className="house-window" data-light="empty" />)}
  </>;
  return <div className="house" data-wall={wallOf(room.id)} data-large={studentHref ? "" : undefined}>
    <span className="house-roof" aria-hidden="true" />
    {studentHref ? <ul className="house-wall" aria-label={`${count(room.students.length, "aluno", "alunos")} de ${room.capacity} vagas`}>{windows}</ul>
      : <div className="house-wall" aria-hidden="true">{windows}</div>}
  </div>;
}

export function HouseLegend() {
  return <ul className="house-legend" aria-label="Legenda das janelas">
    {(Object.keys(lightText) as Light[]).map((light) => <li key={light}><i className="house-window" data-light={light} aria-hidden="true" />{lightText[light]}</li>)}
    <li><i className="house-window" data-light="empty" aria-hidden="true" />Vaga livre</li>
  </ul>;
}

export function ClassCard({ room, href }: { room: ClassBoard; href: string }) {
  const help = room.students.filter(({ support }) => support).length;
  const tasks = [room.questions && count(room.questions, "dúvida sem resposta", "dúvidas sem resposta"), room.reviews && count(room.reviews, "entrega para avaliar", "entregas para avaliar"),
    help && count(help, "aluno precisa de apoio", "alunos precisam de apoio")].filter(Boolean);
  return <li className="class-card"><Link href={href}>
    <House room={room} />
    <div className="min-w-0">
      <h3>{room.name}</h3>
      <p className="class-seats"><b>{room.students.length}</b> de {room.capacity} vagas</p>
      <p className="mt-1 [overflow-wrap:anywhere]">{room.teacher ? <>{room.teacher.active ? "Com " : "Professor sem acesso: "}{room.teacher.name}</> : <strong className="panel-alert">Sem professor</strong>}</p>
      <p className="text-[var(--muted)]">{room.students.length ? `${room.progress}% do curso concluído, em média` : "Esperando os primeiros alunos"}</p>
      {tasks.length > 0 && <ul className="class-tasks">{tasks.map((task) => <li key={String(task)}>{task}</li>)}</ul>}
    </div>
  </Link></li>;
}
