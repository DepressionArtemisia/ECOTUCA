"use server";

import { z } from "zod";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { headers } from "next/headers";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getInvalidFields, isVisible, studentEligibilityIssue } from "@/lib/data/signup-fields";
import { studentSections } from "@/lib/data/student-signup-fields";
import { teacherSections } from "@/lib/data/teacher-signup-fields";
import { guideSections } from "@/lib/data/guide-signup-fields";
import { touristSections } from "@/lib/data/tourist-signup-fields";
import { signupAvailability } from "@/lib/data/signup-availability";

const formSections = { student: studentSections, teacher: teacherSections, guide: guideSections, tourist: touristSections };
const signupValueSchema = z.union([z.string().max(5000), z.boolean(), z.array(z.string().max(500)).max(50)]);
const signupApplicationSchema = z.object({
  id: z.string().uuid(),
  role: z.enum(["student", "teacher", "guide", "tourist"]),
  data: z.record(z.string(), signupValueSchema)
});

export type SignupApplicationInput = z.infer<typeof signupApplicationSchema>;

export type SignupApplicationResult = {
  ok: boolean;
  mode: "prepared" | "supabase";
  id?: string;
  message: string;
};

export async function submitSignupApplication(input: SignupApplicationInput): Promise<SignupApplicationResult> {
  const availability = signupAvailability();
  if (availability === "closed") return { ok: false, mode: "prepared", message: "As inscrições estão temporariamente fechadas." };
  const parsed = signupApplicationSchema.safeParse(input);
  const invalid = { ok: false, mode: "prepared", message: "Confira os campos da inscrição antes de enviar." } as const;
  if (!parsed.success) return invalid;

  const { id, role, data } = parsed.data;
  const fields = formSections[role].flatMap((section) => [...section.fields]);
  if (getInvalidFields(fields, data).length) return invalid;
  const eligibilityIssue = role === "student" ? studentEligibilityIssue(data) : null;
  if (eligibilityIssue) return { ...invalid, message: eligibilityIssue };
  const payload = Object.fromEntries(fields.filter((field) => isVisible(field, data) && data[field.name] !== undefined)
    .map(({ name }) => [name, typeof data[name] === "string" ? data[name].trim() : data[name]]));

  if (availability === "preview") {
    return {
      ok: true,
      mode: "prepared",
      message: "O preenchimento foi validado para demonstração. A inscrição ficou neste navegador."
    };
  }

  const supabase = createSupabaseAdminClient();
  const fingerprintKey = process.env.ECOTUCA_SIGNUP_FINGERPRINT_KEY;
  const clientIp = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim();
  if (!supabase || !fingerprintKey || !clientIp || !isIP(clientIp)) {
    return { ok: false, mode: "supabase", message: "As inscrições estão temporariamente indisponíveis." };
  }
  if (role === "guide" || role === "tourist") return invalid;

  const { data: result, error } = await supabase.rpc("submit_signup_with_receipt", {
    p_id: id, p_role: role, p_name: String(payload.nomeCompleto),
    p_email: String(payload.email).toLowerCase(),
    p_phone: typeof payload.telefone === "string" ? payload.telefone : null,
    p_payload: payload,
    p_fingerprint: createHmac("sha256", fingerprintKey).update(clientIp).digest("hex")
  });
  if (error) {
    return { ok: false, mode: "supabase", message: "Não foi possível enviar a inscrição. Tente novamente." };
  }
  if (result === "limited") return { ok: false, mode: "supabase", message: "O limite temporário de envios foi atingido. Aguarde uma hora e tente novamente, se precisar." };
  if (result !== "accepted") return { ok: false, mode: "supabase", message: "Não foi possível confirmar o protocolo. Reabra o formulário e tente novamente." };
  return {
    ok: true,
    mode: "supabase",
    id,
    message: "Guarde o protocolo. Enviaremos um comprovante ao e-mail informado. O acesso é liberado pela coordenação após a análise."
  };
}
