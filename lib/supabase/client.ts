import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let browserClient: SupabaseClient | undefined;

export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  if (typeof window === "undefined") return createClient(url, anonKey);

  // The singleton may be created before a client-side navigation to /entrar.
  const legacyRecovery = window.location.pathname === "/nova-senha" && window.location.hash.includes("access_token=");
  browserClient ??= withoutHiddenRetries(createClient(url, anonKey, {
    auth: { flowType: legacyRecovery ? "implicit" : "pkce", detectSessionInUrl: legacyRecovery }
  }));
  return browserClient;
}

// O cliente repete cada leitura até 3 vezes (1, 2 e 4 segundos) sem avisar. Somado às tentativas da tela,
// uma falha deixava o aluno mais de 30 segundos em "Carregando". Quem decide repetir é components/providers.tsx.
function withoutHiddenRetries(client: SupabaseClient) {
  const { rest } = client as unknown as { rest?: { retry?: boolean } };
  if (rest) rest.retry = false;
  return client;
}
