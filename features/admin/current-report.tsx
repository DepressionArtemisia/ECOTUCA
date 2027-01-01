"use client";

import { useQuery } from "@tanstack/react-query";
import { EcoButton } from "@/components/brand/eco-button";
import { ReportActions } from "@/features/admin/report-actions";
import { useAuth } from "@/features/auth/auth-provider";
import { loadAdminOverview } from "@/lib/data/admin-overview";

export function CurrentReport() {
  const { user } = useAuth();
  const report = useQuery({
    queryKey: ["admin-current-report", user?.id],
    enabled: user?.source === "supabase",
    queryFn: loadAdminOverview
  });
  const counts = report.data?.state === "ready" ? report.data.counts : null;
  return (
    <section className="space-y-5">
      <header className="workspace-intro">
        <div>
          <h1 className="text-display-lg">Relatórios</h1>
          <p className="mt-2 text-[var(--muted)]">Resumo dos totais registrados na plataforma. A lista com turma, progresso e tempo de estudo de cada aluno sai em Pessoas, no botão Baixar lista.</p>
        </div>
        {counts && <ReportActions counts={counts} />}
      </header>
      {report.isLoading && <p role="status">Calculando os indicadores…</p>}
      {(report.isError || report.data?.state === "error") && <div className="brand-card p-5">
        <p role="alert">Não foi possível carregar o relatório agora.</p>
        <EcoButton className="mt-3" variant="outline" onClick={() => void report.refetch()}>Tentar novamente</EcoButton>
      </div>}
      {counts && <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {counts.map(({ key, label, value, detail }) => <div key={key} className="brand-card p-5">
          <dt className="font-bold">{label}</dt>
          <dd className="mt-2">
            <span className="block text-3xl font-bold tabular-nums">{value}</span>
            <span className="mt-2 block text-sm text-[var(--muted)]">{detail}</span>
          </dd>
        </div>)}
      </dl>}
    </section>
  );
}
