"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EcoButton } from "@/components/brand/eco-button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function PasswordForm({ reset = false }: { reset?: boolean }) {
  const [recovery, setRecovery] = useState<"checking" | "confirm" | "ready" | "unavailable">("checking");
  const [mailToken, setMailToken] = useState<{ hash: string; invite: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => { setReady(true); }, []);

  useEffect(() => {
    if (!reset) return;
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const token = fragment.get("invite") || fragment.get("recovery");
    // O pedido feito no site chega com o prefixo pkce_; o convite da coordenação, sem ele.
    if (token && /^(pkce_)?[a-f\d]{32,128}$/i.test(token)) {
      setMailToken({ hash: token, invite: fragment.has("invite") });
      setRecovery("confirm");
      return;
    }
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setRecovery("unavailable");
      return;
    }
    let active = true;
    let recovered = false;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" && active) {
        recovered = true;
        setRecovery("ready");
      }
    });
    const timeout = window.setTimeout(() => {
      if (active && !recovered) setRecovery("unavailable");
    }, 3500);
    return () => {
      active = false;
      window.clearTimeout(timeout);
      subscription.unsubscribe();
    };
  }, [reset]);

  async function confirmLink() {
    if (!mailToken || busy) return;
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.verifyOtp({ token_hash: mailToken.hash, type: "recovery" });
      if (error || !data.session) throw error ?? new Error("Session unavailable");
      window.history.replaceState(null, "", window.location.pathname);
      setMailToken(null);
      setRecovery("ready");
    } catch {
      setRecovery("unavailable");
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || busy) return;
    const values = new FormData(event.currentTarget);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setMessage("A recuperação de senha está indisponível neste ambiente.");
      return;
    }
    const password = String(values.get("password") ?? "");
    if (reset && password !== values.get("confirmation")) {
      setMessage("As duas senhas precisam ser iguais.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      if (reset) {
        const { error } = await supabase.auth.updateUser({ password });
        if (error?.code === "same_password") { setMessage("Essa já é a sua senha atual. Escolha outra."); return; }
        if (error) throw error;
        // Quem acabou de provar que é dono do e-mail entra direto; as sessões abertas em outros aparelhos caem.
        await supabase.auth.signOut({ scope: "others" });
        window.location.assign("/app");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(String(values.get("email")).trim(), {
          redirectTo: new URL("/nova-senha", window.location.origin).href
        });
        if (error && error.status !== 404) throw error;
        setMessage("Se houver uma conta com esse e-mail, você receberá um link. Confira também a caixa de spam.");
      }
    } catch {
      setMessage(reset ? "Não foi possível alterar a senha. Solicite um novo link e tente novamente." : "Não foi possível solicitar o link agora. Aguarde um pouco e tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  if (reset && recovery === "checking") return <p className="mt-5" role="status">Verificando o link…</p>;
  if (reset && recovery === "confirm") return (
    <div className="mt-5 space-y-3">
      <p>{mailToken?.invite ? "Seu e-mail está confirmado. Falta escolher a senha para entrar." : "Você pediu para trocar a senha da sua conta."}</p>
      <EcoButton type="button" size="lg" onClick={confirmLink} disabled={busy}>{busy ? "Aguarde…" : mailToken?.invite ? "Criar minha senha" : "Trocar minha senha"}</EcoButton>
    </div>
  );
  if (reset && recovery === "unavailable") {
    return <p className="mt-5">Este link está inválido ou expirado. <Link href="/recuperar-senha" className="underline underline-offset-4">Solicite outro link</Link>.</p>;
  }

  return (
    <div className="mt-5">
      <form method="post" onSubmit={submit} className="space-y-4">
        {reset ? (
          <>
            <label className="block text-sm font-bold">Senha nova
              <input className="field-control mt-2 w-full" name="password" type="password" autoComplete="new-password" minLength={12} aria-describedby="password-length" required />
            </label>
            <p id="password-length" className="text-sm text-[var(--muted)]">Use pelo menos 12 caracteres.</p>
            <label className="block text-sm font-bold">Repita a senha
              <input className="field-control mt-2 w-full" name="confirmation" type="password" autoComplete="new-password" minLength={12} required />
            </label>
          </>
        ) : (
          <label className="block text-sm font-bold">E-mail
            <input className="field-control mt-2 w-full" name="email" type="email" autoComplete="email" required />
          </label>
        )}
        <EcoButton type="submit" disabled={!ready || busy}>{busy ? "Aguarde…" : reset ? "Salvar e entrar" : "Enviar link de recuperação"}</EcoButton>
      </form>
      {message && <p className="mt-4 rounded-lg bg-[var(--surface-alt)] p-3 text-sm" role="status">{message}</p>}
      <Link href="/entrar" className="inline-action mt-3 text-sm">Voltar para entrar</Link>
    </div>
  );
}
