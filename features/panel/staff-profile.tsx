"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { EcoButton } from "@/components/brand/eco-button";
import { useAuth } from "@/features/auth/auth-provider";
import { loadOwnPhone, updateOwnAccount } from "@/lib/data/panels";
import { ActionNote } from "./action-note";
import { roleText } from "./format";
import { PanelState } from "./live";
import { useAction } from "./use-action";
import "./panel.css";

// Professor e coordenação corrigem o próprio nome e telefone.
export function StaffProfile() {
  const { user } = useAuth();
  const cache = useQueryClient();
  const phone = useQuery({ queryKey: ["own-phone", user?.id], enabled: Boolean(user?.id), queryFn: () => loadOwnPhone(user!.id!) });
  const { busy, note, run } = useAction();
  if (!user?.id) return null;
  const id = user.id;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    void run(async () => { await updateOwnAccount(id, String(fields.get("name")), String(fields.get("phone"))); await cache.invalidateQueries({ queryKey: ["own-phone"] }); }, "Dados salvos. O nome novo aparece no menu na próxima vez que você abrir a plataforma.");
  }
  return <div className="workspace-grid max-w-xl">
    <header><h1 className="display-2">Meu perfil</h1><p className="mt-2 text-[var(--muted)] [overflow-wrap:anywhere]">{roleText[user.role]}, {user.email}</p></header>
    {phone.data === undefined ? <PanelState query={phone} /> : <form method="post" onSubmit={submit} className="brand-card space-y-4 p-5">
      <label className="block font-bold">Nome completo<input name="name" required minLength={3} maxLength={160} defaultValue={user.name} autoComplete="name" className="field-control mt-1 w-full" /></label>
      <p className="text-sm text-[var(--muted)]">{user.role === "teacher" ? "Os alunos veem este nome na turma e nas mensagens." : "Professores e alunos veem este nome nos avisos e mensagens."}</p>
      <label className="block font-bold">Telefone<input name="phone" type="tel" maxLength={40} defaultValue={phone.data} autoComplete="tel" className="field-control mt-1 w-full" /></label>
      <EcoButton type="submit" disabled={busy}>{busy ? "Salvando…" : "Salvar"}</EcoButton><ActionNote note={note} /></form>}
    <section><h2 className="text-card-title">Senha</h2><p className="mb-2 mt-1 text-[var(--muted)]">Para trocar a senha, peça um link por e-mail. Quem entra com Google não precisa de senha aqui.</p>
      <Link href="/recuperar-senha" className="inline-action underline">Trocar senha</Link></section>
  </div>;
}
