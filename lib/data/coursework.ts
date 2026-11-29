import { createSupabaseBrowserClient } from "@/lib/supabase/client";

function client() {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("A conexão com a plataforma está indisponível.");
  return supabase;
}

export async function listCohorts() {
  const { data, error } = await client().from("cohorts")
    .select("id,name,status,cohort_students(status),cohort_teachers(teacher_id)")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data.map((row) => ({
    id: row.id, name: row.name, status: row.status,
    students: row.cohort_students.filter(({ status }) => status === "active").length,
    teachers: row.cohort_teachers.length
  }));
}

export async function listCohortOptions() {
  const supabase = client();
  const [tracks, profiles] = await Promise.all([
    supabase.from("learning_tracks").select("id,title").eq("status", "published").order("title"),
    supabase.from("profiles").select("id,full_name,role").eq("status", "approved").in("role", ["student", "teacher"]).order("full_name")
  ]);
  if (tracks.error) throw tracks.error;
  if (profiles.error) throw profiles.error;
  return { tracks: tracks.data, profiles: profiles.data };
}

export async function createCohort(name: string, track: string) {
  const { error } = await client().from("cohorts").insert({ name, track_id: track || null, status: "active" });
  if (error) throw error;
}

export async function addCohortMember(cohort: string, profile: string) {
  const { error } = await client().rpc("add_cohort_member", { p_cohort: cohort, p_profile: profile });
  if (error) throw error;
}

export async function publishAssignment(cohort: string, title: string, instructions: string, due: string) {
  const { error } = await client().from("assignments").insert({
    cohort_id: cohort, title, instructions, due_at: due ? `${due}T23:59:59-03:00` : null, status: "published"
  });
  if (error) throw error;
}

export async function listPublishedAssignments() {
  const { data, error } = await client().from("assignments").select("id,title,cohort_id,status,due_at")
    .in("status", ["published", "closed"]).order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

export type DeliveryStatus = "submitted" | "changes_requested" | "approved";
export type StudentAssignment = {
  id: string; title: string; instructions: string | null; due_at: string | null; status: "published" | "closed";
  cohort: string;
  submission?: { status: DeliveryStatus; body: string | null; feedback: string | null };
};

export async function listStudentAssignments(userId: string): Promise<StudentAssignment[]> {
  const { data, error } = await client().from("assignments")
    .select("id,title,instructions,due_at,status,cohorts(name),submissions(status,body,feedback)")
    .eq("submissions.student_id", userId).in("status", ["published", "closed"])
    .order("due_at", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false });
  if (error) throw error;
  return (data as unknown as (Omit<StudentAssignment, "cohort" | "submission"> & {
    cohorts: { name: string } | null; submissions: NonNullable<StudentAssignment["submission"]>[];
  })[]).map(({ cohorts, submissions, ...assignment }) => ({
    ...assignment, cohort: cohorts?.name ?? "", submission: submissions[0]
  }));
}

export async function sendAssignment(id: string, body: string) {
  const { data, error } = await client().rpc("send_assignment", { p_assignment: id, p_body: body });
  if (error) throw error;
  return data === true;
}

export type ReviewItem = {
  id: string; assignment: string; cohort_id: string; cohort: string; student: string;
  submitted_at: string; body: string | null;
};

export async function listPendingReviews(includeBody = false): Promise<ReviewItem[]> {
  const { data, error } = await client().rpc("pending_assignment_reviews", { p_include_body: includeBody });
  if (error) throw error;
  return data ?? [];
}

export async function reviewAssignment(item: ReviewItem, decision: Exclude<DeliveryStatus, "submitted">, feedback: string) {
  const { data, error } = await client().rpc("review_submission", {
    submission_id: item.id, decision, note: feedback, submission_version: item.submitted_at
  });
  if (error) throw error;
  return data === true;
}
