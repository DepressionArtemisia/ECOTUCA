"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { EcoButton } from "@/components/brand/eco-button";
import { EmptyHouse } from "@/components/brand/empty-house";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/features/auth/auth-provider";
import { buttonVariants } from "@/components/ui/button";
import { listAccountCertificates, listAccountNotices, markNoticesRead } from "@/lib/data/account-records";

const date = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeZone: "America/Sao_Paulo" });

function RecordState({ waiting, failed, reload }: { waiting: boolean; failed: boolean; reload: () => void }) {
  if (waiting) return <p role="status">Carregando informações…</p>;
  if (failed) return (
    <div className="brand-card p-5">
      <p role="alert">Não foi possível consultar seus dados agora.</p>
      <EcoButton className="mt-3" variant="outline" onClick={reload}>Tentar novamente</EcoButton>
    </div>
  );
  return null;
}

export function AccountNotices() {
  const { user } = useAuth();
  const id = user?.id;
  const records = useQuery({ queryKey: ["account-notices", id], enabled: !!id, queryFn: () => listAccountNotices(id!) });
  const cache = useQueryClient();
  const unread = records.data?.some((notice) => !notice.read_at) ?? false;
  // Abrir a página já conta como leitura. O selo "Nova" continua até a próxima visita, para dar tempo de ver o que chegou.
  useEffect(() => {
    if (!id || !unread) return;
    void markNoticesRead(id).then(() => cache.invalidateQueries({ queryKey: ["unread-notices"] })).catch(() => {});
  }, [id, unread, records.dataUpdatedAt, cache]);
  return (
    <section className="mx-auto max-w-4xl space-y-4">
      <header className="workspace-intro"><h1 className="text-display-lg">Avisos</h1></header>
      <RecordState waiting={records.isLoading} failed={records.isError} reload={() => void records.refetch()} />
      {records.isSuccess && (records.data.length ? <ul className="space-y-3">{records.data.map((notice) => (
        <li key={notice.id} className="brand-card p-5 [overflow-wrap:anywhere]">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-bold">{notice.title}</h2>
            {!notice.read_at && <Badge tone="mint">Novo</Badge>}
          </div>
          {notice.message && <p className="mt-2 whitespace-pre-wrap text-[var(--muted)]">{notice.message}</p>}
          <p className="mt-2 text-sm text-[var(--muted)]">{date.format(new Date(notice.created_at))}</p>
          {notice.href !== "/app/notificacoes" && (notice.href?.startsWith("/app/") || notice.type === "assignment_review") && <Link href={notice.href ?? "/app/aluno/atividades"} className="inline-action mt-1 text-sm">Abrir</Link>}
        </li>
      ))}</ul> : <p className="brand-card p-5">Nenhum aviso por enquanto.</p>)}
    </section>
  );
}

export function AccountCertificates() {
  const { user } = useAuth();
  const id = user?.id;
  const records = useQuery({ queryKey: ["account-certificates", id], enabled: !!id, queryFn: () => listAccountCertificates(id!) });
  return (
    <section className="mx-auto max-w-5xl space-y-4">
      <h1 className="text-display-lg">Certificados</h1>
      <RecordState waiting={records.isLoading} failed={records.isError} reload={() => void records.refetch()} />
      {records.isSuccess && (records.data.length ? <ul className="grid gap-4 md:grid-cols-2">{records.data.map((item) => (
        <li key={item.id} className="brand-card p-5 [overflow-wrap:anywhere]">
          <Badge tone={item.revoked ? "coral" : "mint"}>{item.revoked ? "Cancelado" : "Emitido"}</Badge>
          <h2 className="text-card-title mt-3">{item.title}</h2>
          <p className="mt-2 text-sm">Código {item.number}</p>
          {item.issuedAt && <p className="mt-1 text-sm text-[var(--muted)]">{date.format(new Date(item.issuedAt))}</p>}
          {!item.revoked && item.holder && <Link href={`/app/aluno/certificados/${item.id}`} className={buttonVariants({ className: "mt-4" })}>Abrir certificado</Link>}
        </li>
      ))}</ul> : <EmptyHouse title="Seu certificado mora no alto do morro" href="/app/aluno/trilhas" action="Ver a trilha">Conclua todas as etapas obrigatórias e ele sai aqui, com o seu nome.</EmptyHouse>)}
    </section>
  );
}
