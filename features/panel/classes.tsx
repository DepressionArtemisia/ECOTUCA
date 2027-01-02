"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { EcoButton } from "@/components/brand/eco-button";
import { listPublishedTracks, loadClassBoard, loadClassRules, loadPeople, saveClass, type ClassBoard, type ClassStatus } from "@/lib/data/panels";
import { ActionNote } from "./action-note";
import { classStatusText, count } from "./format";
import { ClassCard, HouseLegend } from "./house";
import { LiveStamp, PanelState, useLive } from "./live";
import { useAction } from "./use-action";
import "./panel.css";

export function AdminClasses() {
  const board = useLive(["classes"], loadClassBoard);
  const [creating, setCreating] = useState(false);
  const rooms = board.data ?? [];
  const open = rooms.filter(({ status }) => status === "active" || status === "planned");
  const past = rooms.filter(({ status }) => status === "finished" || status === "archived");
  const free = open.filter(({ intake_open }) => intake_open).reduce((sum, room) => sum + Math.max(0, room.capacity - room.students.length), 0);
  return <div className="workspace-grid">
    <header className="workspace-intro"><div><h1 className="display-2">Turmas</h1><p className="mt-2 max-w-[60ch] text-[var(--muted)]">Cada janela é uma vaga. Aluno novo entra sozinho na primeira turma com vaga, e outra turma abre quando todas enchem.</p></div>
      <div className="flex flex-wrap items-center gap-3"><LiveStamp query={board} /><EcoButton onClick={() => setCreating(!creating)} aria-expanded={creating}><Plus size={17} aria-hidden="true" /> Nova turma</EcoButton></div></header>
    {creating && <ClassForm onDone={() => setCreating(false)} />}
    {!board.data ? <PanelState query={board} /> : <>
      <section aria-labelledby="abertas"><div className="panel-head"><h2 id="abertas" className="text-section-title">Abertas</h2><p className="text-[var(--muted)]">{count(free, "vaga para alunos novos", "vagas para alunos novos")}</p></div>
        {open.length ? <><HouseLegend /><ul className="class-street">{open.map((room) => <ClassCard key={room.id} room={room} href={`/app/admin/turmas/${room.id}`} />)}</ul></>
          : <p className="panel-empty">Nenhuma turma aberta. Ela abre sozinha quando o curso estiver publicado e o primeiro aluno entrar. Se preferir, crie agora.</p>}</section>
      {past.length > 0 && <section aria-labelledby="encerradas"><h2 id="encerradas" className="text-section-title mb-3">Encerradas</h2><ul className="class-street">{past.map((room) => <ClassCard key={room.id} room={room} href={`/app/admin/turmas/${room.id}`} />)}</ul></section>}
    </>}
  </div>;
}

export function ClassForm({ room, onDone }: { room?: ClassBoard; onDone?: () => void }) {
  const router = useRouter();
  const { busy, note, run } = useAction();
  const options = useQuery({ queryKey: ["panel", "class-form"], queryFn: async () => {
    const [tracks, people, rules] = await Promise.all([listPublishedTracks(), loadPeople(), loadClassRules()]);
    return { tracks, rules, teachers: people.filter(({ role, status }) => role === "teacher" && status === "approved").sort((a, b) => a.name.localeCompare(b.name, "pt-BR")) };
  } });
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const text = (name: string) => String(fields.get(name) ?? "").trim();
    let id = "";
    const saved = await run(async () => { id = await saveClass({ id: room?.id ?? null, name: text("name"), track: text("track") || null, teacher: text("teacher") || null, capacity: Number(text("capacity")),
      intake: fields.get("intake") === "on", status: text("status") as ClassStatus, starts: text("starts") || null, ends: text("ends") || null }); }, "Turma salva.");
    if (saved && !room) { onDone?.(); router.push(`/app/admin/turmas/${id}`); }
  }
  if (!options.data) return <PanelState query={options} />;
  const { tracks, teachers, rules } = options.data;
  const defaultTrack = rules.track_id ?? tracks.find(({ status }) => status === "published")?.id ?? "";
  return <form key={room ? [room.name, room.capacity, room.teacher?.id, room.status, room.intake_open, room.track_id].join("|") : "nova"} method="post" onSubmit={(event) => void submit(event)} className="brand-card space-y-3 p-5">
    <h2 className="text-card-title">{room ? "Dados da turma" : "Nova turma"}</h2>
    <div className={room ? "space-y-3" : "grid gap-3 sm:grid-cols-2 lg:grid-cols-3"}>
      <label className="block text-sm font-bold">Nome<input name="name" required minLength={3} maxLength={120} defaultValue={room?.name} className="field-control mt-1 w-full" /></label>
      <label className="block text-sm font-bold">Professor<select name="teacher" defaultValue={room ? room.teacher?.active ? room.teacher.id : "" : teachers[0]?.id ?? ""} className="field-control mt-1 w-full"><option value="">Sem professor por enquanto</option>{teachers.map(({ id, name, classes }) => <option key={id} value={id}>{name} ({classes?.length ? count(classes.length, "turma", "turmas") : "sem turma"})</option>)}</select></label>
      <label className="block text-sm font-bold">Limite de alunos<input name="capacity" type="number" required min={1} max={500} defaultValue={room?.capacity ?? rules.capacity} className="field-control mt-1 w-full" /></label>
      <label className="block text-sm font-bold">Curso<select name="track" defaultValue={room ? room.track_id ?? "" : defaultTrack} className="field-control mt-1 w-full"><option value="">Sem curso</option>{tracks.map(({ id, title, status }) => <option key={id} value={id}>{title}{status === "published" ? "" : " (rascunho)"}</option>)}</select></label>
      <label className="block text-sm font-bold">Situação<select name="status" defaultValue={room?.status ?? "active"} className="field-control mt-1 w-full">{(Object.keys(classStatusText) as ClassStatus[]).map((status) => <option key={status} value={status}>{classStatusText[status]}</option>)}</select></label>
      <div className="grid grid-cols-2 gap-3"><label className="block min-w-0 text-sm font-bold">Início<input name="starts" type="date" defaultValue={room?.starts_on ?? ""} className="field-control mt-1 w-full" /></label>
        <label className="block min-w-0 text-sm font-bold">Fim<input name="ends" type="date" defaultValue={room?.ends_on ?? ""} className="field-control mt-1 w-full" /></label></div>
    </div>
    <label className="flex min-h-11 items-center gap-3 font-bold"><input name="intake" type="checkbox" defaultChecked={room?.intake_open ?? true} className="h-5 w-5 accent-[#335595]" />Recebe alunos novos sozinha</label>
    <div className="flex flex-wrap gap-2"><EcoButton type="submit" disabled={busy}>{busy ? "Salvando…" : room ? "Salvar turma" : "Criar turma"}</EcoButton>{onDone && <EcoButton variant="outline" onClick={onDone}>Cancelar</EcoButton>}</div>
    <ActionNote note={note} />
  </form>;
}
