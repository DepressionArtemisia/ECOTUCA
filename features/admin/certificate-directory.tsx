"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { EcoButton } from "@/components/brand/eco-button";
import { useAuth } from "@/features/auth/auth-provider";
import { CourseworkState, courseworkDate } from "@/features/coursework/coursework-state";
import { listAccountCertificates, type Certificate } from "@/lib/data/account-records";
import { errorText, rpc } from "@/lib/data/course";

export function CertificateDirectory() {
  const { user } = useAuth();
  const records = useQuery({ queryKey: ["account-certificates", "all"], enabled: Boolean(user?.id), queryFn: () => listAccountCertificates() });
  return <section className="mx-auto max-w-5xl space-y-4">
    <header><h1 className="text-display-lg">Certificados</h1><p className="mt-3 text-[var(--muted)]">O certificado sai quando o aluno conclui todas as etapas obrigatórias. Aqui você corrige o nome ou cancela um certificado. Antes da emissão, o nome é corrigido na ficha da pessoa, em Pessoas.</p></header>
    {!records.isSuccess ? <CourseworkState pending={!records.isError} retry={() => void records.refetch()} />
      : records.data.length ? <ul className="space-y-3">{records.data.map((item) => <Row key={item.id} item={item} refresh={() => void records.refetch()} />)}</ul>
        : <p className="brand-card p-5">Nenhum certificado emitido até agora.</p>}
  </section>;
}

function Row({ item, refresh }: { item: Certificate; refresh: () => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [confirming, setConfirming] = useState(false);
  async function run(name: string, args: Record<string, unknown>, success: string) {
    if (busy) return;
    setBusy(true);
    try { await rpc(name, args); setMessage(success); setConfirming(false); refresh(); } catch (error) { setMessage(errorText(error)); } finally { setBusy(false); }
  }
  function rename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run("correct_holder_name", { p_user: item.userId, p_name: String(new FormData(event.currentTarget).get("name")) }, "Nome corrigido no certificado e no perfil.");
  }
  return <li className="brand-card min-w-0 p-5 [overflow-wrap:anywhere]">
    <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-bold">{item.holder || "Sem nome"}</h2>{item.revoked && <Badge tone="coral">Cancelado</Badge>}</div>
    <p className="mt-1">{item.title}</p>
    <p className="text-sm text-[var(--muted)]">{item.number}{item.issuedAt ? `, emitido em ${courseworkDate.format(new Date(item.issuedAt))}` : ""}</p>
    <details className="mt-2"><summary className="inline-action cursor-pointer text-sm">Corrigir ou cancelar</summary>
      <form method="post" onSubmit={rename} className="mt-2 flex flex-wrap items-end gap-2">
        <label className="block min-w-0 flex-1 basis-60 text-sm font-bold">Nome completo<input key={item.holder} name="name" required minLength={3} maxLength={160} defaultValue={item.holder} className="field-control mt-1 w-full" /></label>
        <EcoButton type="submit" variant="outline" disabled={busy}>Corrigir nome</EcoButton>
      </form>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {confirming || item.revoked ? <EcoButton variant={item.revoked ? "outline" : "coral"} disabled={busy} onClick={() => void run("set_certificate_revoked", { p_certificate: item.id, p_revoked: !item.revoked }, item.revoked ? "Certificado reativado." : "Certificado cancelado.")}>{item.revoked ? "Reativar" : "Confirmar cancelamento"}</EcoButton>
          : <EcoButton variant="outline" onClick={() => setConfirming(true)}>Cancelar certificado</EcoButton>}
        {!item.revoked && <Link href={`/app/admin/certificados/${item.id}`} className="inline-action text-sm">Abrir certificado</Link>}
      </div>
    </details>
    {message && <p role="status" className="mt-2 text-sm font-bold">{message}</p>}
  </li>;
}
