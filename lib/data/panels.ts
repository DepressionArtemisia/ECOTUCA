import { db, rpc } from "@/lib/data/course";
import type { UserRole, UserStatus } from "@/types/domain";

export type Support = "exam" | "not_started" | "stopped" | null;
export type ClassStudent = {
  id: string; name: string; completed: number; awaiting: number; total: number; joined_at: string; last_activity: string | null;
  study_seconds: number; certificate: string | null; support: Support;
};
export type ClassStatus = "planned" | "active" | "finished" | "archived";
export type ClassBoard = {
  id: string; name: string; status: ClassStatus; capacity: number; intake_open: boolean; starts_on: string | null; ends_on: string | null;
  track_id: string | null; track: string | null; teacher: { id: string; name: string; active: boolean } | null;
  students: ClassStudent[]; progress: number; reviews: number; questions: number;
};
export type PanelEvent = { at: string; kind: string; text: string; actor: string | null; person: string | null };
export type PanelDay = { day: string; new: number; active: number; minutes: number; lessons: number };
export type AdminPanel = {
  at: string; days: number;
  queue: Record<"approvals" | "waiting" | "no_teacher" | "questions" | "late_reviews" | "support", number>;
  now: { online: number; studying: number };
  totals: Record<"students" | "teachers" | "classes" | "seats" | "progress" | "started" | "certificates", number>;
  period: Record<"new_students" | "new_students_before" | "active_students" | "active_students_before" | "study_seconds" | "study_seconds_before"
    | "lessons" | "certificates" | "exam_passed" | "exam_attempts", number> & { reply_hours: number | null };
  series: PanelDay[]; events: PanelEvent[];
};
export type Person = {
  id: string; name: string; email: string; phone: string | null; role: UserRole; status: UserStatus; created_at: string; last_seen: string | null; online: boolean;
  cohort_id: string | null; cohort: string | null; completed: number | null; total: number | null; study_seconds: number; certificate: string | null;
  support: Support; classes: string[] | null;
};
export type CourseStep = {
  id: string; title: string; kind: string; module: string; module_id: string; completed: number; started: number; minutes: number | null; attempts: number | null; score: number | null;
};
export type PersonStep = {
  id: string; title: string; kind: string; module: string; module_id: string; status: string | null; completed_at: string | null; minutes: number | null; attempts: number; score: number | null;
};
export type PersonRecord = {
  id: string; name: string; role: UserRole; status: UserStatus; created_at: string; last_seen: string | null; online: boolean;
  email?: string; phone?: string | null; neighborhood?: string | null; birth_date?: string | null; bio?: string | null;
  application?: { role: string; submitted_at: string; status: string; payload: Record<string, unknown>; note: string | null } | null;
  class?: { id: string; name: string; joined_at: string; completed: number; awaiting: number; total: number; study_seconds: number; last_activity: string | null; support: Support; certificate: string | null; teacher: string | null } | null;
  steps?: PersonStep[]; study?: { day: string; minutes: number }[];
  answers?: { title: string; lesson: string; text: string | null; status: string; feedback: string | null; submitted_at: string }[];
  classes?: { id: string; name: string; status: ClassStatus; capacity: number; students: number }[];
  work?: { reviews_done: number; reviews_waiting: number; review_hours: number | null; messages: number; questions_waiting: number; reply_hours: number | null };
  events: PanelEvent[];
};
export type OpenQuestion = { id: string; subject: string; member: string; member_id: string; cohort: string | null; lesson: string | null; audience: "teacher" | "admin"; body: string; asked_at: string };
export type ClassRules = { auto: boolean; capacity: number; track_id: string | null };
export type Heartbeat = { status: UserStatus | "missing"; role?: UserRole; unread?: number; notice?: { id: string; title: string; message: string | null; href: string | null; created_at: string } | null };

export const loadAdminPanel = (days: number) => rpc<AdminPanel>("admin_panel", { p_days: days });
export const loadClassBoard = async () => (await rpc<ClassBoard[]>("cohort_board")).sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { numeric: true }));
export const loadPeople = () => rpc<Person[]>("people_directory");
export const loadPerson = (id: string) => rpc<PersonRecord | null>("person_record", { p_person: id });
export const loadCourseSteps = (cohort?: string) => rpc<{ students: number; steps: CourseStep[] }>("course_steps", { p_cohort: cohort ?? null });
export const listOpenQuestions = () => rpc<OpenQuestion[]>("open_questions");
export const sendHeartbeat = (lesson: string | null) => rpc<Heartbeat>("heartbeat", { p_lesson: lesson });

export const saveClass = (input: { id: string | null; name: string; track: string | null; teacher: string | null; capacity: number; intake: boolean; status: ClassStatus; starts: string | null; ends: string | null }) =>
  rpc<string>("save_cohort", { p_cohort: input.id, p_name: input.name, p_track: input.track, p_teacher: input.teacher, p_capacity: input.capacity,
    p_intake_open: input.intake, p_status: input.status, p_starts: input.starts, p_ends: input.ends });
export const moveStudent = (student: string, cohort: string | null) => rpc<null>("move_student", { p_student: student, p_cohort: cohort });
export const placeStudent = (student: string) => rpc<string>("place_student_now", { p_student: student });
export const setPersonAccess = (person: string, status: "approved" | "suspended" | "inactive") => rpc<null>("set_person_access", { p_person: person, p_status: status });
export const setPersonRole = (person: string, role: string) => rpc<null>("set_person_role", { p_person: person, p_role: role });
export const updatePerson = (person: string, input: { name: string; phone: string; neighborhood: string; birth: string }) =>
  rpc<null>("update_person", { p_person: person, p_name: input.name, p_phone: input.phone, p_neighborhood: input.neighborhood, p_birth: input.birth || null });
export const sendNotice = (to: string, target: string | null, title: string, message: string) =>
  rpc<number>("send_notice", { p_to: to, p_target: target, p_title: title, p_message: message });
export type SentNotice = { id: string; sent_at: string; title: string; message: string; audience: string | null; author: string | null; recipients: number; readers: number };
export const loadSentNotices = (cohort?: string) => rpc<SentNotice[]>("sent_notices", { p_cohort: cohort ?? null });
// O dono da conta corrige só nome e telefone; perfil e acesso continuam com a coordenação.
export async function updateOwnAccount(id: string, name: string, phone: string) {
  const { data, error } = await db().from("profiles").update({ full_name: name.trim(), phone: phone.trim() || null }).eq("id", id).select("id");
  if (error) throw error;
  if (!data.length) throw new Error("Conta não encontrada");
}
export async function loadOwnPhone(id: string) {
  const { data, error } = await db().from("profiles").select("phone").eq("id", id).single();
  if (error) throw error;
  return (data.phone as string | null) ?? "";
}
export const saveClassRules = (rules: ClassRules) => rpc<number>("save_class_rules", { p_auto: rules.auto, p_capacity: rules.capacity, p_track: rules.track_id });

export async function loadClassRules(): Promise<ClassRules> {
  const { data, error } = await db().from("system_settings").select("value").eq("key", "turmas").maybeSingle();
  if (error) throw error;
  const value = (data?.value ?? {}) as Partial<ClassRules>;
  return { auto: value.auto ?? true, capacity: value.capacity ?? 30, track_id: value.track_id ?? null };
}

export async function listPublishedTracks() {
  const { data, error } = await db().from("learning_tracks").select("id,title,status").order("title");
  if (error) throw error;
  return data as { id: string; title: string; status: string }[];
}

export type StudentDetails = {
  preferred_name: string | null; city: string | null; bond: string | null; education_level: string | null; interests: string[] | null; availability: string[] | null;
  device: string | null; accessibility: string | null; guardian_name: string | null; guardian_phone: string | null; guardian_email: string | null; guardian_confirmed_at: string | null;
};
// A tabela chega com o novo cadastro do aluno. Até lá, a ficha mostra só o que já existe.
export async function loadStudentDetails(id: string): Promise<StudentDetails | null> {
  const { data, error } = await db().from("student_details")
    .select("preferred_name,city,bond,education_level,interests,availability,device,accessibility,guardian_name,guardian_phone,guardian_email,guardian_confirmed_at").eq("user_id", id).maybeSingle();
  return error ? null : data as StudentDetails | null;
}
export const confirmGuardian = (id: string) => rpc<null>("confirm_guardian", { p_student: id, p_confirmed: true });
