"use client";

import { useState, type FormEvent } from "react";
import { EcoButton } from "@/components/brand/eco-button";
import { db, type LessonDetail } from "@/lib/data/course";

const audioTypes: Record<string, string> = { mp3: "audio/mpeg", m4a: "audio/mp4", ogg: "audio/ogg" };

export function LessonEditor({ lesson, onSaved }: { lesson: LessonDetail; onSaved: () => Promise<unknown> }) {
  const [message, setMessage] = useState<{ text: string; failed?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>, success: string) {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      await action();
      await onSaved();
      setMessage({ text: success });
    } catch (error) {
      setMessage({ failed: true, text: error instanceof Error && error.name === "Aviso" ? error.message : "Não foi possível salvar. Confira os dados e tente de novo." });
    } finally {
      setBusy(false);
    }
  }
  const warn = (text: string) => Object.assign(new Error(text), { name: "Aviso" });

  function saveText(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const text = (name: string) => String(fields.get(name) ?? "").trim();
    void run(async () => {
      const video = text("video");
      const id = /(?:youtu\.be\/|v=|embed\/|^)([A-Za-z0-9_-]{11})(?:[?&].*)?$/.exec(video)?.[1] ?? null;
      if (video && !id) throw warn("Confira o endereço do vídeo do YouTube.");
      if (text("title").length < 3) throw warn("Informe o título da etapa.");
      const { error } = await db().from("lessons").update({
        title: text("title"), description: text("description") || null, content: text("content") || null, video_id: id,
        video_provider: id ? "youtube" : null, duration_minutes: Number(text("minutes")) || 0, status: text("status")
      }).eq("id", lesson.id);
      if (error) throw error;
    }, "Etapa salva.");
  }

  function addFile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const file = fields.get("file") as File;
    void run(async () => {
      const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
      const type = extension === "pdf" ? "application/pdf" : audioTypes[extension];
      if (!type || !file.size || file.size > 50 * 1024 * 1024) throw warn("Envie um PDF, MP3, M4A ou OGG de até 50 MB.");
      const { data: { user } } = await db().auth.getUser();
      const id = crypto.randomUUID();
      const path = `${user!.id}/aula-${id}.${extension}`;
      const { error } = await db().storage.from("lesson-materials").upload(path, file, { contentType: type });
      if (error) throw error;
      const { error: linkError } = await db().from("lesson_materials").insert({
        id, lesson_id: lesson.id, kind: extension === "pdf" ? "pdf" : "audio", title: String(fields.get("title")).trim(),
        credit: String(fields.get("credit") ?? "").trim() || null, transcript: String(fields.get("transcript") ?? "").trim() || null,
        path, order_index: 1000 + lesson.materials.length
      });
      if (linkError) { await db().storage.from("lesson-materials").remove([path]); throw linkError; }
      form.reset();
    }, "Material anexado à etapa.");
  }

  return <details className="brand-card p-5">
    <summary className="cursor-pointer font-bold">Editar esta etapa</summary>
    <form key={`${lesson.id}:${lesson.content}:${lesson.status}`} method="post" onSubmit={saveText} className="mt-4 space-y-3">
      <label className="block text-sm font-bold">Título<input name="title" required minLength={3} maxLength={200} defaultValue={lesson.title} className="field-control mt-1 w-full" /></label>
      <label className="block text-sm font-bold">Descrição<textarea name="description" rows={2} defaultValue={lesson.description ?? ""} className="field-control mt-1 w-full" /></label>
      <label className="block text-sm font-bold">Texto (Markdown)<textarea name="content" rows={14} defaultValue={lesson.content ?? ""} className="field-control mt-1 w-full font-mono text-sm font-normal" /></label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block text-sm font-bold">Vídeo do YouTube<input name="video" defaultValue={lesson.video_id ?? ""} className="field-control mt-1 w-full" /></label>
        <label className="block text-sm font-bold">Duração (min)<input name="minutes" type="number" min={0} max={600} defaultValue={lesson.duration_minutes ?? 0} className="field-control mt-1 w-full" /></label>
        <label className="block text-sm font-bold">Situação<select name="status" defaultValue={lesson.status} className="field-control mt-1 w-full"><option value="draft">Rascunho</option><option value="published">Publicada</option><option value="archived">Arquivada</option></select></label>
      </div>
      <p className="text-sm text-[var(--muted)]">Importar o pacote do curso de novo substitui os textos editados aqui. Arquivos anexados são mantidos.</p>
      <EcoButton type="submit" disabled={busy}>{busy ? "Salvando…" : "Salvar etapa"}</EcoButton>
    </form>
    <form method="post" onSubmit={addFile} className="mt-6 space-y-3 border-t border-[var(--border-soft)] pt-5">
      <p className="font-bold">Anexar PDF ou áudio</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-bold">Nome para o aluno<input name="title" required minLength={2} maxLength={200} className="field-control mt-1 w-full" /></label>
        <label className="block text-sm font-bold">Autoria ou narração<input name="credit" maxLength={200} className="field-control mt-1 w-full" /></label>
      </div>
      <label className="block text-sm font-bold">Arquivo<input name="file" type="file" required accept=".pdf,.mp3,.m4a,.ogg" className="mt-1 block w-full" /></label>
      <label className="block text-sm font-bold">Transcrição do áudio (para quem não pode ouvir)<textarea name="transcript" rows={3} className="field-control mt-1 w-full" /></label>
      <EcoButton type="submit" variant="outline" disabled={busy}>Anexar</EcoButton>
    </form>
    {lesson.materials.some((item) => item.path) && <ul className="mt-4 space-y-2">{lesson.materials.filter((item) => item.path).map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2">
      <span className="min-w-0 [overflow-wrap:anywhere]">{item.title}</span>
      <EcoButton variant="outline" disabled={busy} onClick={() => void run(async () => {
        const { error } = await db().from("lesson_materials").delete().eq("id", item.id);
        if (error) throw error;
        await db().storage.from("lesson-materials").remove([item.path!]);
      }, "Material removido.")}>Remover<span className="sr-only"> {item.title}</span></EcoButton>
    </li>)}</ul>}
    {message && <p role={message.failed ? "alert" : "status"} className="mt-3 font-bold">{message.text}</p>}
  </details>;
}
