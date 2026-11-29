import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export type CohortSummary = { id: string; name: string; status: string; students: number; toReview: number };
export type ReviewItem = { id: string; assignment: string; cohort: string; student: string; submittedAt: string };

export type TeacherOverview =
  | { state: "ready"; cohorts: CohortSummary[]; queue: ReviewItem[] }
  | { state: "not_configured" }
  | { state: "error"; message: string };

type CohortRow = { id: string; name: string; status: string; cohort_students: { student_id: string }[] | null };
type SubmissionRow = {
  id: string; submitted_at: string;
  assignments: { title: string; cohort_id: string } | { title: string; cohort_id: string }[] | null;
  profiles: { full_name: string } | { full_name: string }[] | null;
};

const one = <T,>(value: T | T[] | null): T | undefined => Array.isArray(value) ? value[0] : value ?? undefined;

// Tabela inexistente (migração de turmas ainda não aplicada) vira um estado próprio.
function missingTable(code?: string) {
  return code === "42P01" || code === "PGRST205" || code === "PGRST200";
}

export async function loadTeacherOverview(teacherId: string): Promise<TeacherOverview> {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return { state: "error", message: "A plataforma está sem conexão com o banco de dados." };

  const cohorts = await supabase.from("cohort_teachers")
    .select("cohorts(id, name, status, cohort_students(student_id))")
    .eq("teacher_id", teacherId);
  if (cohorts.error) {
    return missingTable(cohorts.error.code) ? { state: "not_configured" } : { state: "error", message: "Não foi possível carregar suas turmas agora." };
  }

  const cohortRows = (cohorts.data ?? []).map((row) => one((row as { cohorts: CohortRow | CohortRow[] | null }).cohorts)).filter(Boolean) as CohortRow[];
  const cohortIds = cohortRows.map((cohort) => cohort.id);
  if (!cohortIds.length) return { state: "ready", cohorts: [], queue: [] };

  const submissions = await supabase.from("submissions")
    .select("id, submitted_at, assignments!inner(title, cohort_id), profiles!submissions_student_id_fkey(full_name)")
    .eq("status", "submitted")
    .in("assignments.cohort_id", cohortIds)
    .order("submitted_at", { ascending: true })
    .limit(50);
  if (submissions.error) return { state: "error", message: "Não foi possível carregar as entregas agora." };

  const names = new Map(cohortRows.map((cohort) => [cohort.id, cohort.name]));
  const queue = ((submissions.data ?? []) as unknown as SubmissionRow[]).map((row) => {
    const assignment = one(row.assignments);
    return {
      id: row.id,
      assignment: assignment?.title ?? "Atividade",
      cohort: names.get(assignment?.cohort_id ?? "") ?? "",
      student: one(row.profiles)?.full_name ?? "Aluno",
      submittedAt: row.submitted_at
    };
  });
  const pendingByCohort = new Map<string, number>();
  ((submissions.data ?? []) as unknown as SubmissionRow[]).forEach((row) => {
    const cohortId = one(row.assignments)?.cohort_id;
    if (cohortId) pendingByCohort.set(cohortId, (pendingByCohort.get(cohortId) ?? 0) + 1);
  });

  return {
    state: "ready",
    cohorts: cohortRows.map((cohort) => ({
      id: cohort.id, name: cohort.name, status: cohort.status,
      students: cohort.cohort_students?.length ?? 0,
      toReview: pendingByCohort.get(cohort.id) ?? 0
    })),
    queue
  };
}
