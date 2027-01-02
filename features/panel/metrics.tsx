"use client";

import Link from "next/link";
import { useState } from "react";
import { loadAdminPanel, loadCourseSteps, loadPeople, type Person } from "@/lib/data/panels";
import { Movement } from "./admin-home";
import { CoursePath, WaitingSteps } from "./course-path";
import { count, num, percent } from "./format";
import { LiveStamp, PanelState, useLive } from "./live";
import "./panel.css";

export function AdminMetrics() {
  const [days, setDays] = useState(30);
  const panel = useLive(["admin", days], () => loadAdminPanel(days), 20);
  const steps = useLive(["steps", "all"], () => loadCourseSteps(), 30);
  const people = useLive(["people"], loadPeople, 30);
  return <div className="workspace-grid">
    <header className="workspace-intro"><div><h1 className="display-2">Indicadores</h1><p className="mt-2 text-[var(--muted)]">Participação, tempo de estudo e onde os alunos param no curso.</p></div><div className="flex flex-wrap items-center gap-4"><LiveStamp query={panel} /><Link href="/app/admin/relatorios" className="inline-action underline">Resumo para imprimir</Link></div></header>
    {!panel.data ? <PanelState query={panel} /> : <Movement data={panel.data} days={days} onDays={setDays} />}
    {people.data && <Journey people={people.data} />}
    {steps.data && <WaitingSteps data={steps.data} />}
    <section aria-labelledby="etapas"><h2 id="etapas" className="text-section-title">Etapa por etapa</h2><p className="mb-3 mt-1 max-w-[65ch] text-[var(--muted)]">Alunos em turma no curso principal. Muitas tentativas ou muita gente parada em uma etapa indicam um conteúdo difícil de entender.</p>
      {!steps.data ? <PanelState query={steps} /> : <CoursePath data={steps.data} detailed />}</section>
  </div>;
}

// Da conta criada ao certificado: cada linha é parte da anterior.
function Journey({ people }: { people: Person[] }) {
  const students = people.filter(({ role, status }) => role === "student" && status === "approved");
  const reached = (share: number) => students.filter((person) => person.certificate || (person.total && percent(person.completed, person.total) >= share)).length;
  const rows: [string, number][] = [["Têm acesso", students.length], ["Estão em uma turma", students.filter(({ cohort_id }) => cohort_id).length],
    ["Concluíram a primeira etapa", students.filter(({ completed, certificate }) => certificate || (completed ?? 0) > 0).length], ["Chegaram à metade", reached(50)], ["Concluíram o curso", reached(100)], ["Receberam o certificado", students.filter(({ certificate }) => certificate).length]];
  return <section aria-labelledby="jornada"><h2 id="jornada" className="text-section-title mb-3">Da entrada ao certificado</h2>
    {students.length ? <ul className="path-list" data-wide="">{rows.map(([label, value]) => <li key={label}><span>{label}</span><span className="path-bar" aria-hidden="true"><i style={{ width: `${percent(value, students.length)}%` }} /></span><span className="path-value">{num(value)} ({percent(value, students.length)}%)</span></li>)}</ul>
      : <p className="panel-empty">Nenhum aluno com acesso. {count(people.length, "pessoa cadastrada", "pessoas cadastradas")}.</p>}</section>;
}
