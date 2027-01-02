"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { EcoButton } from "@/components/brand/eco-button";
import { useAuth } from "@/features/auth/auth-provider";
import { clock } from "./format";

// O servidor não tem canal em tempo real ligado. A consulta curta para quando a aba fica escondida e volta ao abrir.
export function useLive<T>(key: unknown[], load: () => Promise<T>, seconds = 12) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["panel", ...key, user?.id], enabled: user?.source === "supabase", queryFn: load,
    refetchInterval: seconds * 1000, refetchOnWindowFocus: "always", placeholderData: (previous) => previous
  });
}

export function LiveStamp({ query }: { query: UseQueryResult<unknown> }) {
  const failed = query.isError || query.failureCount > 0;
  return <p className="panel-live" data-failed={failed || undefined}>
    <i aria-hidden="true" />
    {failed ? "Sem conexão. Tentando de novo." : query.dataUpdatedAt ? `Ao vivo, atualizado às ${clock.format(query.dataUpdatedAt)}` : "Conectando"}
  </p>;
}

export function PanelState({ query, label = "Carregando os dados do painel" }: { query: UseQueryResult<unknown>; label?: string }) {
  if (query.isError) return <div className="brand-card p-5">
    <p role="alert" className="font-bold">Não foi possível carregar estes dados.</p>
    <EcoButton className="mt-3" variant="outline" onClick={() => void query.refetch()}>Tentar novamente</EcoButton>
  </div>;
  return <div role="status" className="panel-skeleton"><span className="sr-only">{label}</span><i /><i /><i /></div>;
}
