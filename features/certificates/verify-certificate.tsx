"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import type { FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { EcoButton } from "@/components/brand/eco-button";
import { rpc } from "@/lib/data/course";

const longDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "America/Sao_Paulo" });
type Found = { holder_name: string; track_title: string; workload_hours: number | null; issued_at: string; revoked: boolean };

export function VerifyCertificate() {
  const code = useSearchParams().get("codigo")?.trim().toUpperCase() ?? "";
  const router = useRouter();
  const search = useQuery({ queryKey: ["verify-certificate", code], enabled: Boolean(code), retry: 1, queryFn: async () => (await rpc<Found[]>("verify_certificate", { p_code: code }))[0] ?? null });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("codigo") ?? "").trim();
    if (value) router.push(`/certificado?codigo=${encodeURIComponent(value)}`);
  }
  const found = search.data;
  return <div className="space-y-5">
    <form method="get" onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <label className="block min-w-0 flex-1 basis-64 font-bold">Código do certificado
        <input key={code} name="codigo" required defaultValue={code} placeholder="ECO-2026-A1B2C3D4E5F6" autoComplete="off" autoCapitalize="characters" className="field-control mt-2 w-full font-normal" />
      </label>
      <EcoButton type="submit" size="lg">Conferir</EcoButton>
    </form>
    <div aria-live="polite">{!code ? null : search.isPending ? <p>Conferindo…</p>
      : search.isError ? <p role="alert" className="brand-card p-5">Não foi possível conferir agora. Tente de novo em instantes.</p>
        : !found ? <p className="brand-card p-5"><b>Código não encontrado.</b> Confira cada letra e número impressos no certificado.</p>
          : <section className="brand-card p-5 sm:p-7">
            <Badge tone={found.revoked ? "coral" : "mint"}>{found.revoked ? "Cancelado" : "Certificado válido"}</Badge>
            <h2 className="text-section-title mt-3 [overflow-wrap:anywhere]">{found.holder_name}</h2>
            <p className="mt-2 text-lg">{found.track_title}</p>
            <p className="mt-1 text-[var(--muted)]">{found.workload_hours ? `${Number(found.workload_hours).toLocaleString("pt-BR")} horas, emitido` : "Emitido"} em {longDate.format(new Date(found.issued_at))}</p>
          </section>}</div>
  </div>;
}
