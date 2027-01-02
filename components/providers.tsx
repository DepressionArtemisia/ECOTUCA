"use client";

import { type DefaultOptions, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { AuthProvider } from "@/features/auth/auth-provider";

// Recusa do banco não muda se repetir: a tela mostra logo o motivo. Queda de rede ou de conexão tenta mais duas vezes, em um segundo e meio.
// Sem internet, a tela também avisa e oferece tentar de novo, em vez de ficar carregando.
const queryDefaults: DefaultOptions["queries"] = {
  networkMode: "always",
  refetchOnReconnect: true,
  retry: (failures, error) => {
    const { code } = error as { code?: string };
    return failures < 2 && (!code || /^(PGRST0|08|53|57)/.test(code));
  },
  retryDelay: (attempt) => 500 * 2 ** attempt
};

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: queryDefaults } }));

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
}
