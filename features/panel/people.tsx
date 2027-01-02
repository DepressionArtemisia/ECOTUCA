"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, Search } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { EcoButton } from "@/components/brand/eco-button";
import { Progress } from "@/components/ui/progress";
import { loadPeople, type Person } from "@/lib/data/panels";
import { downloadCsv } from "./csv";
import { ago, count, duration, fullDate, num, percent, roleText, statusText, supportText } from "./format";
import { CopyInvite, invites } from "./invite";
import { LiveStamp, PanelState, useLive } from "./live";
import "./panel.css";

const student = (person: Person) => person.role === "student";
const groups: Record<string, { label: string; match: (person: Person) => boolean }> = {
  alunos: { label: "Alunos", match: student },
  professores: { label: "Professores", match: ({ role }) => role === "teacher" },
  novos: { label: "Novos na semana", match: ({ created_at, role }) => Date.now() - Date.parse(created_at) < 7 * 86400000 && !role.includes("admin") },
  apoio: { label: "Precisam de apoio", match: ({ support }) => Boolean(support) },
  "sem-turma": { label: "Sem turma", match: (person) => student(person) && person.status === "approved" && !person.cohort_id },
  "sem-acesso": { label: "Sem acesso", match: ({ status }) => status !== "approved" },
  todos: { label: "Todos", match: () => true }
};
const plain = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const sorts: Record<string, (a: Person, b: Person) => number> = {
  recentes: (a, b) => b.created_at.localeCompare(a.created_at),
  nome: (a, b) => a.name.localeCompare(b.name, "pt-BR"),
  atividade: (a, b) => (b.last_seen ?? "").localeCompare(a.last_seen ?? ""),
  progresso: (a, b) => percent(b.completed, b.total) - percent(a.completed, a.total),
  estudo: (a, b) => b.study_seconds - a.study_seconds
};
const page = 50;

export function PeopleDirectory() {
  const router = useRouter();
  const params = useSearchParams();
  const group = groups[params.get("ver") ?? ""] ? params.get("ver")! : "alunos";
  const [text, setText] = useState("");
  const [room, setRoom] = useState("");
  const [sort, setSort] = useState("recentes");
  const [limit, setLimit] = useState(page);
  const search = plain(useDeferredValue(text).trim());
  const people = useLive(["people"], loadPeople, 15);
  const all = people.data ?? [];
  const rooms = [...new Map(all.filter(({ cohort_id }) => cohort_id).map((person) => [person.cohort_id!, person.cohort!]))].sort((a, b) => a[1].localeCompare(b[1], "pt-BR", { numeric: true }));
  const list = all.filter((person) => groups[group].match(person) && (!room || person.cohort_id === room)
    && (!search || plain(`${person.name} ${person.email} ${person.phone ?? ""} ${person.cohort ?? ""}`).includes(search))).sort(sorts[sort]);

  function exportList() {
    downloadCsv("ecotuca-pessoas.csv", ["Nome", "E-mail", "Telefone", "Perfil", "Situação", "Turma", "Etapas concluídas", "Total de etapas", "Minutos de estudo", "Última atividade", "Entrada", "Certificado"],
      list.map((person) => [person.name, person.email, person.phone ?? "", roleText[person.role], statusText[person.status], person.cohort ?? person.classes?.join(", ") ?? "", person.completed ?? "", person.total ?? "",
        Math.round(person.study_seconds / 60), person.last_seen ? fullDate.format(new Date(person.last_seen)) : "", fullDate.format(new Date(person.created_at)), person.certificate ?? ""]));
  }
  return <div className="workspace-grid">
    <header className="workspace-intro"><div><h1 className="display-2">Pessoas</h1><p className="mt-2 text-[var(--muted)]">Encontre alguém e abra a ficha para ver tudo ou mudar turma, dados e acesso.</p></div><LiveStamp query={people} /></header>
    {!people.data ? <PanelState query={people} /> : <section aria-label="Lista de pessoas">
      <div className="filter-tabs" role="group" aria-label="Mostrar">{Object.entries(groups).map(([key, { label, match }]) => <button key={key} type="button" aria-pressed={key === group}
        onClick={() => { setLimit(page); router.replace(`/app/admin/usuarios?ver=${key}`, { scroll: false }); }}>{label} <b>{num(all.filter(match).length)}</b></button>)}</div>
      <div className="filter-bar">
        <label className="filter-search"><span className="sr-only">Buscar por nome, e-mail, telefone ou turma</span><Search size={18} aria-hidden="true" />
          <input type="search" value={text} onChange={(event) => { setText(event.target.value); setLimit(page); }} placeholder="Nome, e-mail, telefone ou turma" className="field-control w-full" /></label>
        <label className="text-sm font-bold">Turma<select value={room} onChange={(event) => setRoom(event.target.value)} className="field-control"><option value="">Todas</option>{rooms.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label className="text-sm font-bold">Ordem<select value={sort} onChange={(event) => setSort(event.target.value)} className="field-control"><option value="recentes">Entrada mais recente</option><option value="nome">Nome</option><option value="atividade">Última atividade</option><option value="progresso">Maior progresso</option><option value="estudo">Mais tempo de estudo</option></select></label>
        <EcoButton variant="outline" onClick={exportList} disabled={!list.length}><Download size={17} aria-hidden="true" /> Baixar lista</EcoButton>
      </div>
      {(group === "alunos" || group === "professores") && <details className="invite-help"><summary>{group === "alunos" ? "Como entra um aluno novo" : "Como entra um professor novo"}</summary>
        <p>{invites[group === "alunos" ? "student" : "teacher"].text}</p><CopyInvite key={group} kind={group === "alunos" ? "student" : "teacher"} /></details>}
      <p role="status" className="mt-3 text-sm text-[var(--muted)]">{count(list.length, "pessoa", "pessoas")}</p>
      {list.length ? <ul className="people-list">{list.slice(0, limit).map((person) => <PersonRow key={person.id} person={person} />)}</ul>
        : <p className="panel-empty">{search || room ? "Ninguém com esses filtros. Limpe a busca ou escolha outra turma." : "Ninguém neste grupo."}</p>}
      {list.length > limit && <EcoButton variant="outline" className="mt-4" onClick={() => setLimit(limit + page)}>Mostrar mais {Math.min(page, list.length - limit)}</EcoButton>}
    </section>}
  </div>;
}

function PersonRow({ person }: { person: Person }) {
  return <li><Link href={`/app/admin/usuarios/${person.id}`}>
    <div className="min-w-0"><p className="person-name">{person.online && <i className="online-dot" title="Na plataforma agora" />}{person.name}{person.online && <span className="sr-only"> (na plataforma agora)</span>}</p><p className="person-mail">{person.email}</p></div>
    <div className="person-tags">{person.role !== "student" && <Badge tone={person.role === "teacher" ? "blue" : "brown"}>{roleText[person.role]}</Badge>}
      {person.status !== "approved" && <Badge tone="coral">{statusText[person.status]}</Badge>}
      {person.support && <Badge tone="coral">{supportText[person.support]}</Badge>}
      {person.certificate && <Badge tone="mint">Certificado emitido</Badge>}</div>
    <p className="person-class">{person.role === "teacher" ? (person.classes?.length ? person.classes.join(", ") : "Sem turma") : person.role === "student" ? person.cohort ?? "Sem turma" : ""}</p>
    <div className="person-progress">{person.total ? <><Progress value={percent(person.completed, person.total)} label={`Progresso de ${person.name}`} /><span>{person.completed} de {person.total} etapas, {duration(person.study_seconds)}</span></> : null}</div>
    <p className="person-seen">{person.online ? "Agora na plataforma" : person.last_seen ? `Última atividade ${ago(person.last_seen)}` : "Sem atividade registrada"}</p>
  </Link></li>;
}
