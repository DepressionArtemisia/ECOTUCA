import { openStudentWithGoogle, type StudentEntry } from "@/app/actions/student-entry";
import { destinationFor } from "@/lib/auth/destination";
import { googleClientId } from "@/lib/auth/google-client-id";
import { clearGoogleProfile, profileFromCredential, saveGoogleProfile } from "@/lib/auth/google-profile";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";
import { loadAuthProfile } from "@/lib/data/auth";
import { canonicalOrigin } from "@/lib/seo";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export type GoogleId = {
  initialize: (options: Record<string, unknown>) => void;
  renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
  prompt: () => void;
  cancel: () => void;
};
export const googleId = () => (window as Window & { google?: { accounts?: { id?: GoogleId } } }).google?.accounts?.id;

/** Avisa a página que a conta está sendo aberta, para mostrar a espera. */
export const openingEvent = "ecotuca:abrindo-conta";
const announce = (open: boolean) => window.dispatchEvent(new CustomEvent(openingEvent, { detail: open }));

// A entrada direta já responde no lugar certo. Os outros casos voltam para /entrar com a explicação.
const notices: Partial<Record<StudentEntry, string>> = { review: "professor", blocked: "coordenacao", limited: "limite" };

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
  announce(true);
  const signIn = async () => {
    const { data, error } = await supabase.auth.signInWithIdToken({ provider: "google", token: credential, nonce });
    if (error && error.code !== "signup_disabled") throw error;
    return data.user ? await loadAuthProfile(data.user.id) : null;
  };
  let profile = await signIn();
  if (!profile) {
    const entry = await openStudentWithGoogle({ credential, nonce });
    if (entry === "created" || entry === "exists") profile = await signIn();
    if (!profile) {
      await supabase.auth.signOut({ scope: "local" });
      if (notices[entry]) return window.location.assign(`/entrar?aviso=${notices[entry]}`);
      saveGoogleProfile(profileFromCredential(credential));
      return window.location.assign("/cadastro");
    }
  }
  clearGoogleProfile();
  window.location.assign(destinationFor(profile, new URLSearchParams(window.location.search).get("next")));
}

async function prepare() {
  if (!await providerEnabled()) return null;
  await loadScript();
  const google = googleId();
  if (!google) return null;
  const nonce = crypto.randomUUID() + crypto.randomUUID();
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce));
  google.initialize({
    client_id: googleClientId,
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

let ready: Promise<GoogleId | null> | undefined;

/** Google pronto para uso, ou null quando ele não atende neste endereço. */
export function prepareGoogle() {
  const allowed = shouldEnforceAppAccess() && (window.location.origin === canonicalOrigin || process.env.NODE_ENV === "development");
  if (!allowed) return Promise.resolve(null);
  ready ??= prepare().catch(() => null);
  return ready;
}
