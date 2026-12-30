"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Printer, Share2 } from "lucide-react";
import { useState } from "react";
import { EcoButton } from "@/components/brand/eco-button";
import { useAuth } from "@/features/auth/auth-provider";
import { CourseworkState } from "@/features/coursework/coursework-state";
import { listAccountCertificates } from "@/lib/data/account-records";
import { canonicalOrigin } from "@/lib/seo";
import { CertificateSheet } from "./certificate-sheet";

export function CertificatePage({ id }: { id: string }) {
  const { user } = useAuth();
  const admin = user?.role === "admin" || user?.role === "super_admin";
  const [shared, setShared] = useState("");
  const records = useQuery({ queryKey: ["account-certificates", admin ? "all" : user?.id], enabled: Boolean(user?.id), queryFn: () => listAccountCertificates(admin ? undefined : user!.id) });
  if (!records.isSuccess) return <CourseworkState pending={!records.isError} retry={() => void records.refetch()} />;
  const item = records.data.find((entry) => entry.id === id);
  if (!item?.holder) return <section className="brand-card p-5"><h1 className="text-section-title">Certificado indisponível</h1><Link className="inline-action mt-3" href="/app/aluno/certificados">Ver certificados</Link></section>;
  const link = `${canonicalOrigin}/certificado?codigo=${item.number}`;

  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: `Certificado: ${item!.title}`, url: link });
      else { await navigator.clipboard.writeText(link); setShared("Link copiado."); }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setShared(`Copie o link: ${link}`);
    }
  }
  return <section className="mx-auto max-w-5xl space-y-5">
    {/* Só esta tela imprime deitada e sem margem. */}
    <style>{"@page { size: A4 landscape; margin: 0; }"}</style>
    <header className="certificate-actions">
      <h1 className="text-section-title">Seu certificado</h1>
      {item.revoked ? <p role="alert" className="mt-2 font-bold">Este certificado foi cancelado pela coordenação.</p> : <>
        <div className="mt-4 flex flex-wrap gap-2">
          <EcoButton onClick={() => window.print()}><Printer size={17} aria-hidden="true" /> Salvar em PDF ou imprimir</EcoButton>
          <EcoButton variant="outline" onClick={() => void share()}><Share2 size={17} aria-hidden="true" /> Compartilhar link de conferência</EcoButton>
        </div>
        <p className="mt-2 text-sm text-[var(--muted)]">Para guardar o arquivo, escolha “Salvar como PDF” na janela de impressão. Quem tiver o link vê seu nome, o curso e a data.</p>
      </>}
      {shared && <p role="status" className="mt-2 font-bold [overflow-wrap:anywhere]">{shared}</p>}
    </header>
    {!item.revoked && <CertificateSheet holder={item.holder} title={item.title} hours={item.hours} issuedAt={item.issuedAt} number={item.number} site={new URL(canonicalOrigin).host} />}
  </section>;
}
