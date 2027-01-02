import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import test from "node:test";
import { readGoogleCredential } from "../lib/auth/google-credential";

const client = "cliente-ecotuca";
const nonce = "n".repeat(40);
const pair = generateKeyPairSync("rsa", { modulusLength: 2048 });
const keys = [{ ...pair.publicKey.export({ format: "jwk" }), kid: "a" }];
const now = Date.now();
const good = {
  iss: "https://accounts.google.com", aud: client, email: "Ana@Exemplo.com", email_verified: true, name: "Ana Souza",
  nonce: createHash("sha256").update(nonce).digest("hex"), iat: now / 1000 - 5, exp: now / 1000 + 600
};
const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
function token(claims: object, header: object = { alg: "RS256", kid: "a" }, key = pair.privateKey) {
  const body = `${part(header)}.${part(claims)}`;
  return `${body}.${sign("RSA-SHA256", Buffer.from(body), key).toString("base64url")}`;
}
const read = (credential: string, value = nonce) => readGoogleCredential(credential, value, client, keys, now);

test("aceita a credencial assinada e devolve só nome e e-mail", () => {
  assert.deepEqual(read(token({ ...good, role: "admin" })), { email: "ana@exemplo.com", name: "Ana Souza" });
});
test("recusa credencial alterada, de outro emissor, público, prazo ou nonce", () => {
  const other = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
  const [header, , signature] = token(good).split(".");
  const refused = {
    assinatura: token(good, undefined, other), conteudo: `${header}.${part({ ...good, email: "x@exemplo.com" })}.${signature}`,
    algoritmo: `${part({ alg: "none", kid: "a" })}.${part(good)}.`, chave: token(good, { alg: "RS256", kid: "b" }),
    emissor: token({ ...good, iss: "https://exemplo.com" }), publico: token({ ...good, aud: "outro" }),
    vencida: token({ ...good, exp: now / 1000 - 1 }), semPrazo: token({ ...good, exp: undefined }),
    naoVerificado: token({ ...good, email_verified: false }), textoVerdadeiro: token({ ...good, email_verified: "true" }),
    semNonce: token({ ...good, nonce: undefined }), semEmail: token({ ...good, email: undefined }), lixo: "a.b.c"
  };
  for (const [name, credential] of Object.entries(refused)) assert.equal(read(credential), null, name);
  assert.equal(read(token(good), "m".repeat(40)), null, "nonce de outra página");
});
