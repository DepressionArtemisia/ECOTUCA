import { createHash, createPublicKey, verify, type JsonWebKey } from "node:crypto";

type GoogleKey = JsonWebKey & { kid?: string };
type Claims = { iss?: unknown; aud?: unknown; exp?: unknown; iat?: unknown; nonce?: unknown; email?: unknown; email_verified?: unknown; name?: unknown };

const decode = (part: string) => JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as Record<string, unknown>;

/**
 * Confere a credencial assinada pelo Google. Só ela diz quem é a pessoa: nada vindo do navegador fora dela vale.
 * `keys` são as chaves públicas do Google.
 */
export function readGoogleCredential(credential: string, nonce: string, clientId: string, keys: GoogleKey[], now = Date.now()) {
  const parts = credential.split(".");
  if (parts.length !== 3 || nonce.length < 32) return null;
  try {
    const header = decode(parts[0]);
    const key = keys.find((entry) => entry.kid === header.kid);
    if (header.alg !== "RS256" || !key) return null;
    const signed = verify("RSA-SHA256", Buffer.from(`${parts[0]}.${parts[1]}`), createPublicKey({ key, format: "jwk" }), Buffer.from(parts[2], "base64url"));
    if (!signed) return null;
    const claims = decode(parts[1]) as Claims;
    const seconds = now / 1000;
    if (claims.iss !== "https://accounts.google.com" && claims.iss !== "accounts.google.com") return null;
    if (claims.aud !== clientId || claims.email_verified !== true) return null;
    if (typeof claims.exp !== "number" || claims.exp <= seconds || typeof claims.iat !== "number" || claims.iat > seconds + 300) return null;
    if (claims.nonce !== createHash("sha256").update(nonce).digest("hex")) return null;
    if (typeof claims.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(claims.email) || claims.email.length > 254) return null;
    return { email: claims.email.toLowerCase(), name: typeof claims.name === "string" ? claims.name.trim().slice(0, 160) : "" };
  } catch {
    return null;
  }
}

export async function googleKeys(): Promise<GoogleKey[]> {
  const response = await fetch("https://www.googleapis.com/oauth2/v3/certs", { next: { revalidate: 3600 }, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error("Chaves do Google indisponíveis");
  return ((await response.json()) as { keys: GoogleKey[] }).keys;
}
