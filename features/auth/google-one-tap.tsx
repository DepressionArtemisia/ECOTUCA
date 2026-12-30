"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/features/auth/auth-provider";
import { destinationFor } from "@/lib/auth/destination";
import { clearGoogleProfile, profileFromCredential, readGoogleProfile, saveGoogleProfile } from "@/lib/auth/google-profile";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";
import { loadAuthProfile } from "@/lib/data/auth";
import { canonicalOrigin } from "@/lib/seo";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

// Identificador público do cliente Web. O segredo fica só na configuração privada do Auth.
const clientId = "547727967414-p0un9k5ifa0jejcu5e8fqgjcvo9ouv4n.apps.googleusercontent.com";
const pages = new Set(["/", "/entrar", "/login", "/cadastro"]);

type GoogleId = {
  initialize: (options: Record<string, unknown>) => void;
  prompt: () => void;
  cancel: () => void;
};
const googleId = () => (window as Window & { google?: { accounts?: { id?: GoogleId } } }).google?.accounts?.id;

let ready: Promise<GoogleId | null> | undefined;

async function providerEnabled() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return false;
  const response = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } });
  return response.ok && ((await response.json()) as { external?: { google?: boolean } }).external?.google === true;
}

function loadScript() {
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client?hl=pt-BR";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Google indisponível"));
    document.head.append(script);
  });
}

async function finish(credential: string, nonce: string) {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return;
  const { data, error } = await supabase.auth.signInWithIdToken({ provider: "google", token: credential, nonce });
  if (error && error.code !== "signup_disabled") {
    window.location.assign("/entrar?error=google");
    return;
  }
  const profile = data.user ? await loadAuthProfile(data.user.id).catch(() => null) : null;
  if (profile) {
    clearGoogleProfile();
    window.location.assign(destinationFor(profile, new URLSearchParams(window.location.search).get("next")));
    return;
  }
  if (data.user) await supabase.auth.signOut({ scope: "local" });
  saveGoogleProfile(profileFromCredential(credential));
  window.location.assign("/cadastro");
}

async function prepare() {
  if (!await providerEnabled()) return null;
  await loadScript();
  const google = googleId();
  if (!google) return null;
  const nonce = crypto.randomUUID() + crypto.randomUUID();
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce));
  google.initialize({
    client_id: clientId,
    nonce: Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join(""),
    callback: ({ credential }: { credential: string }) => {
      void finish(credential, nonce).catch(() => window.location.assign("/entrar?error=google"));
    },
    auto_select: false,
    cancel_on_tap_outside: false,
    itp_support: true,
    use_fedcm_for_prompt: true
  });
  return google;
}

// Sugestão do Google para continuar com a conta já aberta no navegador. Se ele não responder, a página segue igual.
export function GoogleOneTap() {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const eligible = pages.has(pathname) && !loading && !user;

  useEffect(() => {
    if (!eligible || !shouldEnforceAppAccess() || window.location.origin !== canonicalOrigin) return;
    // Retorno do botão do Google em andamento, ou recusado agora há pouco.
    const query = new URLSearchParams(window.location.search);
    if (query.has("code") || query.has("error")) return;
    // Conta já escolhida nesta aba e ainda sem acesso: não insiste.
    if (readGoogleProfile()) return;
    let active = true;
    ready ??= prepare().catch(() => null);
    void ready.then((google) => { if (active) google?.prompt(); });
    return () => {
      active = false;
      googleId()?.cancel();
    };
  }, [eligible]);

  return null;
}
