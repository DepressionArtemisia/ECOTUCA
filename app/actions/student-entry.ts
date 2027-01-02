"use server";

import { createHmac, randomUUID } from "node:crypto";
import { isIP } from "node:net";
import { headers } from "next/headers";
import { z } from "zod";
import { googleClientId } from "@/lib/auth/google-client-id";
import { googleKeys, readGoogleCredential } from "@/lib/auth/google-credential";
import { signupAvailability } from "@/lib/data/signup-availability";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type StudentEntry = "created" | "exists" | "review" | "blocked" | "limited" | "closed" | "failed";

async function entryContext() {
  if (signupAvailability() !== "open") return null;
  const supabase = createSupabaseAdminClient();
  const key = process.env.ECOTUCA_SIGNUP_FINGERPRINT_KEY;
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim();
  if (!supabase || !key || !ip || !isIP(ip)) return null;
  const digest = (value: string) => createHmac("sha256", key).update(value).digest("hex");
  return { supabase, digest, fingerprint: digest(ip) };
}

/** Abre a conta de aluno de quem entrou com o Google pela primeira vez. Nome e e-mail saem só da credencial assinada. */
export async function openStudentWithGoogle(input: { credential: string; nonce: string }): Promise<StudentEntry> {
  const parsed = z.object({ credential: z.string().min(20).max(6000), nonce: z.string().min(32).max(200) }).safeParse(input);
  if (!parsed.success) return "failed";
  const context = await entryContext();
  if (!context) return "closed";
  const { supabase, digest, fingerprint } = context;
  try {
    const person = readGoogleCredential(parsed.data.credential, parsed.data.nonce, googleClientId, await googleKeys());
    if (!person) return "failed";
    const allowed = await supabase.rpc("allow_student_entry", { p_id: randomUUID(), p_kind: "google", p_fingerprint: fingerprint, p_email_hash: digest(person.email) });
    if (allowed.error) return "failed";
    if (!allowed.data) return "limited";
    const state = await supabase.rpc("student_entry_state", { p_email: person.email });
    if (state.error) return "failed";
    if (state.data !== "open") return state.data as StudentEntry;

    const created = await supabase.auth.admin.createUser({ email: person.email, email_confirm: true });
    if (created.error && created.error.code !== "email_exists") return "failed";
    const opened = await supabase.rpc("open_student_account", { p_name: person.name, p_email: person.email });
    if (!opened.error && (opened.data === "created" || opened.data === "exists")) return opened.data as StudentEntry;
    // Sem perfil a conta não serve: desfaz só a que acabou de nascer aqui.
    if (created.data.user) await supabase.auth.admin.deleteUser(created.data.user.id);
    return opened.data === "review" || opened.data === "blocked" ? opened.data : "failed";
  } catch {
    return "failed";
  }
}

/** Cadastro curto por e-mail. O acesso só abre pelo link enviado ao endereço, e a resposta é igual para qualquer e-mail. */
export async function requestStudentAccess(input: { id: string; name: string; email: string }): Promise<{ ok: boolean; fallback?: boolean; message: string }> {
  const parsed = z.object({ id: z.string().uuid(), name: z.string().trim().min(3).max(160), email: z.string().trim().toLowerCase().email().max(254) }).safeParse(input);
  if (!parsed.success) return { ok: false, message: "Confira seu nome e seu e-mail." };
  const context = await entryContext();
  if (!context) return { ok: false, message: "O cadastro está indisponível agora. Tente de novo mais tarde." };
  const { id, name, email } = parsed.data;
  const { data, error } = await context.supabase.rpc("request_student_access", {
    p_id: id, p_name: name, p_email: email, p_fingerprint: context.fingerprint, p_email_hash: context.digest(email)
  });
  if (error?.code === "PGRST202") return { ok: false, fallback: true, message: "" };
  if (data === "limited") return { ok: false, message: "Muitos pedidos em pouco tempo. Espere uma hora e tente de novo." };
  if (error || data !== "accepted") return { ok: false, message: "Não foi possível enviar agora. Tente de novo." };
  return { ok: true, message: "" };
}
