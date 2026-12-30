"use client";

import Link from "next/link";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { EcoButton } from "@/components/brand/eco-button";
import { useAuth } from "@/features/auth/auth-provider";
import { accountHome, loadAuthProfile, type CurrentUser } from "@/lib/data/auth";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getAccessDecision, getAppAccessRequirement } from "@/lib/auth/access-policy";

const googleReturn = "ecotuca:google-return";

function destinationFor(user: CurrentUser, next: string | null) {
  if (!next?.startsWith("/app/") || next.includes("\\")) return accountHome(user);
  const destination = new URL(next, window.location.origin);
  if (destination.origin !== window.location.origin || !getAppAccessRequirement(destination.pathname)
    || !getAccessDecision(user, destination.pathname).allowed) return accountHome(user);
  return destination.pathname + destination.search + destination.hash;
}

export function LoginForm({ googleEnabled = false }: { googleEnabled?: boolean }) {
  const router = useRouter();
  const { login } = useAuth();
  const [message, setMessage] = useState("");
  const [unregistered, setUnregistered] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [ready, setReady] = useState(false);

  const handledReturn = useRef(false);

  useEffect(() => {
    if (handledReturn.current) return;
    handledReturn.current = true;
    const query = new URLSearchParams(window.location.search);
    if (!googleEnabled || (!query.has("code") && !query.has("error"))) {
      setReady(true);
      return;
    }
    const code = query.get("code");
    // O Auth devolve signup_disabled quando a conta Google não tem cadastro aprovado.
    const noAccount = query.get("error_code") === "signup_disabled";
    const denied = !noAccount && query.get("error") === "access_denied";
    window.history.replaceState(null, "", window.location.pathname);
    setLoading(true);
    async function completeGoogleLogin() {
      const supabase = createSupabaseBrowserClient();
      const next = sessionStorage.getItem(googleReturn);
      sessionStorage.removeItem(googleReturn);
      if (!code || next === null || !supabase) throw new Error("OAuth unavailable");
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (error || !data.user) throw error ?? new Error("Missing session");
      const profile = await loadAuthProfile(data.user.id).catch(() => null);
      if (!profile) {
        await supabase.auth.signOut({ scope: "local" });
        throw new Error("Missing profile");
      }
      window.location.replace(destinationFor(profile, next));
    }
    void completeGoogleLogin().catch(() => {
      setUnregistered(noAccount);
      setMessage(noAccount ? "Esta conta Google ainda não tem acesso. Se você já se inscreveu com este e-mail, aguarde a aprovação da coordenação." : denied ? "A entrada com Google foi cancelada." : "Não foi possível entrar com Google. Use a conta vinculada ao seu cadastro ou entre com e-mail e senha.");
      setLoading(false);
      setReady(true);
    });
  }, [googleEnabled]);

  async function loginWithGoogle() {
    if (!ready || loading) return;
    setLoading(true);
    setMessage("");
    setUnregistered(false);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) throw new Error("OAuth unavailable");
      sessionStorage.setItem(googleReturn, new URLSearchParams(window.location.search).get("next") ?? "");
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: new URL("/entrar", window.location.origin).href,
          queryParams: { prompt: "select_account" }, skipBrowserRedirect: true
        }
      });
      if (error || !data.url) throw error ?? new Error("Missing authorization URL");
      window.location.assign(data.url);
    } catch {
      setMessage("Não foi possível iniciar a entrada com Google. Tente novamente ou use e-mail e senha.");
      setLoading(false);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || loading) return;
    const form = new FormData(event.currentTarget);
    setLoading(true);
    setMessage("");
    setUnregistered(false);
    try {
      const result = await login(String(form.get("email")).trim(), String(form.get("password")));
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(result.user ? destinationFor(result.user, next) : "/entrar");
    } catch {
      setMessage("Não foi possível entrar agora. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form method="post" onSubmit={submit} className="brand-card p-6 sm:p-9">
      <h1 className="text-display-lg">Entrar</h1>
      <p className="mt-3 text-[var(--muted)]">Use o e-mail informado no seu cadastro.</p>
      {googleEnabled && <div className="mt-5 space-y-3">
        <EcoButton type="button" variant="outline" className="w-full" disabled={!ready || loading} onClick={loginWithGoogle}>
          {loading ? "Aguarde…" : "Entrar com Google"}
        </EcoButton>
        <p className="text-center text-sm text-[var(--muted)]">Ou entre com e-mail e senha</p>
      </div>}
      <div className="mt-6 space-y-4">
        <label className="block text-sm font-bold">
          E-mail
          <input name="email" type="email" autoComplete="username" required className="field-control mt-2 w-full" />
        </label>
        <label htmlFor="login-password" className="block text-sm font-bold">Senha</label>
        <div className="!mt-2 flex gap-2">
          <input id="login-password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required className="field-control min-w-0 flex-1" />
          <button type="button" className="icon-control" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}>
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>
      {message && <p className="mt-4 text-sm font-semibold" role="alert">{message}</p>}
      {unregistered && <Link href="/cadastro" className="inline-action mt-2">Fazer minha inscrição</Link>}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <EcoButton type="submit" disabled={!ready || loading}><LogIn size={17} />{loading ? "Entrando…" : "Entrar"}</EcoButton>
        <Link href="/recuperar-senha" className="inline-action text-sm">Esqueci minha senha</Link>
      </div>
    </form>
  );
}
