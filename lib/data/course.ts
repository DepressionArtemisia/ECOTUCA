import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export type LessonKind = "lesson" | "review" | "exam" | "project";
export type LessonState = "locked" | "open" | "awaiting_review" | "completed";
export type ActivityType = "single_choice" | "multiple_choice" | "true_false" | "ordering" | "matching" | "classify"
  | "fill_blank" | "scenario" | "checklist" | "reflection" | "open_text";

export type Item = { id: string; text: string };
export type ScenarioNode = Item & { choices: (Item & { next: string })[] };
export type ActivityConfig = {
  options?: Item[]; statements?: Item[]; items?: Item[]; left?: Item[]; right?: Item[];
  text?: string; bank?: string[]; start?: string; nodes?: ScenarioNode[]; min_words?: number; criteria?: string[];
};
export type Answer = {
  choice?: string; choices?: string[]; values?: Record<string, boolean>; order?: string[]; pairs?: Record<string, string>;
  blanks?: Record<string, string>; path?: string[]; checked?: string[]; text?: string;
};
export type Graded = {
  score?: number; items?: Record<string, boolean | { score?: number; feedback?: string }>;
  note?: string; explanation?: string; critical?: boolean;
};
export type Activity = {
  id: string; type: ActivityType; title: string; prompt: string | null; config: ActivityConfig;
  is_required: boolean; requires_review: boolean; min_score: number; is_critical: boolean; order_index: number;
};
export type SavedAnswer = {
  activity_id: string; answer: Answer; score: number | null; result: Graded; feedback: string | null; attempts: number;
  status: "graded" | "submitted" | "changes_requested" | "approved";
};
export type ExamAttempt = { id: string; score: number; passed: boolean; answers: Record<string, Answer>; results: Record<string, Graded>; created_at: string };
export type Material = { id: string; kind: "pdf" | "audio" | "link"; title: string; credit: string | null; url: string | null; path: string | null; transcript: string | null; order_index: number };

export type CourseLesson = {
  id: string; title: string; description: string | null; kind: LessonKind; duration_minutes: number | null;
  is_required: boolean; status: string; order_index: number; state: LessonState;
};
export type CourseModule = { id: string; title: string; description: string | null; order_index: number; lessons: CourseLesson[] };
export type Course = {
  id: string; title: string; description: string | null; status: string; sequential: boolean; certificate_enabled: boolean;
  estimated_hours: number | null; order_index: number; modules: CourseModule[]; completed: number; total: number; ready: boolean;
};
export type LessonDetail = {
  id: string; title: string; description: string | null; content: string | null; kind: LessonKind; status: string;
  passing_score: number; retry_minutes: number; video_id: string | null; video_provider: string | null;
  video_duration_seconds: number | null; duration_minutes: number | null;
  activities: Activity[]; materials: Material[];
};

export function db() {
  const client = createSupabaseBrowserClient();
  if (!client) throw new Error("A conexão com a plataforma está indisponível.");
  return client;
}

export async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await db().rpc(name, args);
  if (error) throw error;
  return data as T;
}

// As regras do banco respondem em português. Falhas técnicas recebem um texto geral.
export function errorText(error: unknown, fallback = "Não foi possível concluir agora. Confira sua conexão e tente de novo.") {
  const known = error && typeof error === "object" && "code" in error && "message" in error
    && ["22023", "55000", "42501"].includes(String(error.code)) && !String(error.message).startsWith("permission denied");
  return known ? String((error as { message: string }).message) : fallback;
}

export const isUuid = (value: string) => /^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value);

const courseFields = "id,title,description,status,sequential,certificate_enabled,estimated_hours,order_index,learning_modules(id,title,description,order_index,lessons(id,title,description,kind,duration_minutes,is_required,status,order_index))";
const byOrder = <T extends { order_index: number; id: string }>(a: T, b: T) => a.order_index - b.order_index || (a.id < b.id ? -1 : 1);

// Sem studentId, a trilha abre em prévia: todas as aulas acessíveis e nada é gravado.
export async function loadCourses(studentId?: string, trackId?: string): Promise<Course[]> {
  let query = db().from("learning_tracks").select(courseFields);
  if (trackId) query = query.eq("id", trackId);
  const [tracks, progress] = await Promise.all([
    query,
    studentId ? db().from("lesson_progress").select("lesson_id,status").eq("user_id", studentId) : null
  ]);
  if (tracks.error) throw tracks.error;
  if (progress?.error) throw progress.error;
  const done = new Map((progress?.data ?? []).map((row) => [row.lesson_id as string, row.status as string]));

  return (tracks.data as unknown as (Omit<Course, "modules"> & { learning_modules: CourseModule[] })[]).map(({ learning_modules, ...track }) => {
    let blocked = false;
    const modules = learning_modules.sort(byOrder).map((module) => ({
      ...module,
      lessons: module.lessons.filter((lesson) => studentId ? lesson.status === "published" : lesson.status !== "archived").sort(byOrder).map((lesson) => {
        const saved = done.get(lesson.id);
        const finished = saved === "completed" || saved === "awaiting_review";
        const state: LessonState = finished ? saved : studentId && track.sequential && blocked ? "locked" : "open";
        if (!finished && lesson.is_required) blocked = true;
        return { ...lesson, state };
      })
    })).filter((module) => module.lessons.length);
    const required = modules.flatMap((module) => module.lessons).filter((lesson) => lesson.is_required);
    const completed = required.filter((lesson) => lesson.state === "completed").length;
    return { ...track, modules, total: required.length, completed, ready: required.length > 0 && completed === required.length };
  }).sort(byOrder);
}

export async function loadLesson(lessonId: string, studentId?: string) {
  if (!isUuid(lessonId)) return null;
  const { data, error } = await db().from("lessons")
    .select("id,title,description,content,kind,status,passing_score,retry_minutes,video_id,video_provider,video_duration_seconds,duration_minutes,learning_modules(track_id),lesson_activities(id,type,title,prompt,config,is_required,requires_review,min_score,is_critical,order_index),lesson_materials(id,kind,title,credit,url,path,transcript,order_index)")
    .eq("id", lessonId).eq("lesson_activities.is_active", true).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { learning_modules, lesson_activities, lesson_materials, ...rest } = data as unknown as Omit<LessonDetail, "activities" | "materials"> & {
    learning_modules: { track_id: string }; lesson_activities: Activity[]; lesson_materials: Material[];
  };
  const lesson: LessonDetail = { ...rest, activities: lesson_activities.sort(byOrder), materials: lesson_materials.sort(byOrder) };
  const [courses, answers, attempts] = await Promise.all([
    loadCourses(studentId, learning_modules.track_id),
    studentId && lesson.kind !== "exam" && lesson.activities.length
      ? db().from("activity_answers").select("activity_id,answer,score,result,status,feedback,attempts").eq("user_id", studentId).in("activity_id", lesson.activities.map(({ id }) => id))
      : null,
    studentId && lesson.kind === "exam"
      ? db().from("exam_attempts").select("id,score,passed,answers,results,created_at").eq("user_id", studentId).eq("lesson_id", lessonId).order("created_at", { ascending: false }).limit(20)
      : null
  ]);
  if (answers?.error) throw answers.error;
  if (attempts?.error) throw attempts.error;
  if (!courses[0]) return null;
  return { lesson, course: courses[0], answers: (answers?.data ?? []) as SavedAnswer[], attempts: (attempts?.data ?? []) as ExamAttempt[] };
}

export type LessonBundle = NonNullable<Awaited<ReturnType<typeof loadLesson>>>;

// Registra a abertura para o painel oferecer a retomada. Falha aqui não interrompe a aula.
export async function touchLesson(userId: string, lessonId: string) {
  const now = new Date().toISOString();
  await db().from("lesson_progress").upsert({ user_id: userId, lesson_id: lessonId, last_watched_at: now, updated_at: now }, { onConflict: "user_id,lesson_id" });
}

export type SubmitResult = Graded & { status: SavedAnswer["status"]; attempts: number; best: number | null; done: boolean };
export const submitActivity = (id: string, answer: Answer) => rpc<SubmitResult>("submit_activity", { p_activity: id, p_answer: answer });
export const submitExam = (id: string, answers: Record<string, Answer>) => rpc<{ score: number; passed: boolean; missed_critical: number }>("submit_exam", { p_lesson: id, p_answers: answers });
export const completeLesson = (id: string) => rpc<"missing" | "awaiting_review" | "completed">("complete_lesson", { p_lesson: id });
export const issueCertificate = (trackId: string) => rpc<string>("issue_certificate", { p_track: trackId });

export function answerDone(activity: Activity, saved?: SavedAnswer) {
  if (!saved) return false;
  if (activity.type === "checklist" || activity.type === "reflection") return true;
  if (activity.type === "open_text") return !activity.requires_review || saved.status === "approved" || saved.status === "submitted";
  return (saved.score ?? 0) >= activity.min_score;
}

export async function materialUrl(path: string) {
  const { data, error } = await db().storage.from("lesson-materials").createSignedUrl(path, 3600);
  if (error) throw error;
  return data.signedUrl;
}

export type ActivityReview = {
  activity_id: string; student_id: string; student: string; track: string; lesson: string; activity: string; prompt: string | null;
  criteria: string[] | null; body: string; attempts: number; blocks_completion: boolean; submitted_at: string;
};
export const listActivityReviews = () => rpc<ActivityReview[]>("pending_activity_reviews");
export const reviewActivity = (item: ActivityReview, decision: "approved" | "changes_requested", note: string) =>
  rpc<boolean>("review_activity", { p_activity: item.activity_id, p_student: item.student_id, p_decision: decision, p_note: note, p_version: item.submitted_at });

export type StudentProgress = {
  student_id: string; student: string; completed: number; awaiting: number; total: number; exam_score: number | null; last_activity: string | null; certificate: string | null;
};
export const listCohortProgress = (cohort: string) => rpc<StudentProgress[]>("cohort_progress", { p_cohort: cohort });
