"use client";

import { Megaphone } from "lucide-react";
import type { FormEvent } from "react";
import { EcoButton } from "@/components/brand/eco-button";
import { sendNotice } from "@/lib/data/panels";
import { ActionNote } from "./action-note";
import { count } from "./format";
import { useAction } from "./use-action";

export type NoticeTarget = { value: string; label: string };

// O valor do destino é "tipo" ou "tipo:id". Com um só destino, a escolha some.
export function NoticeForm({ targets, title = "Enviar aviso" }: { targets: NoticeTarget[]; title?: string }) {
  const { busy, note, run } = useAction();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const [to, id] = String(fields.get("to") ?? targets[0].value).split(":");
    void run(() => sendNotice(to, id ?? null, String(fields.get("title")), String(fields.get("message"))),
      (sent) => sent ? `Aviso enviado para ${count(sent, "pessoa", "pessoas")}. Quem está com a plataforma aberta vê em poucos segundos.` : "Ninguém com acesso liberado recebeu este aviso.")
      .then((saved) => { if (saved) form.reset(); });
  }
  return <form method="post" onSubmit={submit} className="brand-card space-y-3 p-5">
    <h2 className="text-card-title">{title}</h2>
    {targets.length > 1 && <label className="block text-sm font-bold">Para
      <select name="to" className="field-control mt-1 w-full">{targets.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</select></label>}
    <label className="block text-sm font-bold">Título<input name="title" required minLength={3} maxLength={120} className="field-control mt-1 w-full" /></label>
    <label className="block text-sm font-bold">Mensagem<textarea name="message" required maxLength={1000} rows={3} className="field-control mt-1 w-full font-normal" /></label>
    <EcoButton type="submit" disabled={busy}><Megaphone size={17} aria-hidden="true" /> {busy ? "Enviando…" : "Enviar aviso"}</EcoButton>
    <ActionNote note={note} />
  </form>;
}
