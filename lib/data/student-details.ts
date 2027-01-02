import { casaTones, type CasaTone } from "@/components/brand/casa";
import { db, rpc } from "@/lib/data/course";

// Trocar a versão quando os termos mudarem de sentido: o painel volta a pedir o aceite.
export const termsVersion = "2027-01";
export const childAge = 12;

export type StudentDetails = {
  full_name: string; email: string; birth_date: string | null; phone: string | null; neighborhood: string | null;
  preferred_name: string | null; avatar: string | null; city: string | null; bond: string | null; education_level: string | null;
  interests: string[]; availability: string[]; device: string | null; accessibility: string | null;
  guardian_name: string | null; guardian_phone: string | null; guardian_email: string | null; guardian_confirmed_at: string | null;
  terms_version: string | null;
};

const empty = {
  preferred_name: null, avatar: null, city: null, bond: null, education_level: null, interests: [], availability: [], device: null,
  accessibility: null, guardian_name: null, guardian_phone: null, guardian_email: null, guardian_confirmed_at: null, terms_version: null
};

/** null quando o banco ainda não tem a ficha: as telas seguem como antes. */
export async function loadStudentDetails(userId: string): Promise<StudentDetails | null> {
  const [profile, details] = await Promise.all([
    db().from("profiles").select("full_name,email,birth_date,phone,neighborhood").eq("id", userId).single(),
    db().from("student_details").select(Object.keys(empty).join(",")).eq("user_id", userId).maybeSingle()
  ]);
  if (details.error && ["PGRST205", "42P01"].includes(details.error.code)) return null;
  if (profile.error) throw profile.error;
  if (details.error) throw details.error;
  return { ...empty, ...(details.data as object | null), ...profile.data } as StudentDetails;
}

export type DetailsInput = Partial<Record<Exclude<keyof StudentDetails, "email" | "guardian_confirmed_at">, string | string[] | null>>;
export const saveStudentDetails = (data: DetailsInput) => rpc<"ready" | "incomplete" | "waiting">("save_student_details", { p_data: data });

export const firstStepsDone = (details: StudentDetails | null | undefined) => details === null || Boolean(details?.birth_date && details.terms_version);

export function ageOn(birth: string | null, today = new Date()) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birth ?? "");
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const before = today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day);
  return today.getFullYear() - year - (before ? 1 : 0);
}

export function readAvatar(avatar: string | null | undefined): { tone: CasaTone; shape: number } {
  const [tone, shape] = (avatar ?? "").split("-");
  return casaTones.includes(tone as CasaTone) ? { tone: tone as CasaTone, shape: Number(shape) || 0 } : { tone: "coral", shape: 1 };
}

export type MyClass = { state: "placed" | "waiting"; cohort_id: string | null; cohort: string | null; teachers: { id: string; name: string }[]; classmates: number; track_id: string | null };
export const loadMyClass = () => rpc<MyClass>("my_class").catch(() => null);
