"use client";

import { loadClassBoard } from "@/lib/data/panels";
import { NoticeForm } from "./notice-form";
import { SentNotices } from "./sent-notices";
import { PanelState, useLive } from "./live";
import "./panel.css";

export function AdminNotices() {
  const board = useLive(["classes"], loadClassBoard, 30);
  const rooms = (board.data ?? []).filter(({ status, students }) => status === "active" && students.length > 0);
  return <div className="workspace-grid max-w-3xl">
    <header className="workspace-intro"><div><h1 className="display-2">Avisos</h1><p className="mt-2 max-w-[60ch] text-[var(--muted)]">O aviso aparece na tela de quem está com a plataforma aberta e fica guardado nas notificações. Para conversar com uma pessoa, use Mensagens.</p></div></header>
    {!board.data ? <PanelState query={board} /> : <NoticeForm title="Novo aviso" targets={[{ value: "students", label: "Todos os alunos" }, { value: "teachers", label: "Todos os professores" }, { value: "all", label: "Alunos e professores" },
      ...rooms.map(({ id, name }) => ({ value: `cohort:${id}`, label: `Alunos da ${name}` }))]} />}
    <SentNotices />
  </div>;
}
