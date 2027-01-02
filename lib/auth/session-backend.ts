// Carregado só quando há sessão ou alguém entra. Assim as páginas públicas não baixam o cliente do banco.
export { loadAuthProfile, loginWithSupabaseOrDemo, logoutEverywhere } from "@/lib/data/auth";
export { createSupabaseBrowserClient } from "@/lib/supabase/client";
