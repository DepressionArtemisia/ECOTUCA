// Nome e e-mail da conta Google de quem ainda não tem acesso. Ficam só nesta aba, para preencher a inscrição.
const key = "ecotuca:google-profile";

export type GoogleProfile = { name: string; email: string };

export function profileFromCredential(credential: string): GoogleProfile {
  const payload = credential.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  const bytes = Uint8Array.from(atob(payload), (char) => char.charCodeAt(0));
  const claims = JSON.parse(new TextDecoder().decode(bytes)) as { name?: unknown; email?: unknown };
  return { name: typeof claims.name === "string" ? claims.name : "", email: typeof claims.email === "string" ? claims.email : "" };
}

export function saveGoogleProfile(profile: GoogleProfile) {
  try { sessionStorage.setItem(key, JSON.stringify(profile)); } catch {}
}

export function readGoogleProfile(): GoogleProfile | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? "null") as GoogleProfile | null;
    return typeof saved?.email === "string" && saved.email ? { name: String(saved.name ?? ""), email: saved.email } : null;
  } catch {
    return null;
  }
}

export function clearGoogleProfile() {
  try { sessionStorage.removeItem(key); } catch {}
}
