import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { learningTracks, notices } from "@/lib/mock-data/ecotuca";

export type TrackTone = "blue" | "mint" | "orange" | "coral";

export type LessonSummary = {
  id: string;
  title: string;
  durationMinutes: number;
  order: number;
  total: number;
  percent: number;
};

export type TrackSummary = {
  id: string;
  title: string;
  description: string;
  tone: TrackTone;
  totalLessons: number;
  completedLessons: number;
  percent: number;
  nextLesson?: LessonSummary;
};

export type NoticeSummary = { id: string; title: string; message?: string; unread: boolean };

export type StudentOverview =
  | { state: "ready"; source: "supabase" | "exemplo"; tracks: TrackSummary[]; resume?: LessonSummary & { trackTitle: string; tone: TrackTone }; certificates: number; notices: NoticeSummary[] }
  | { state: "empty"; source: "supabase"; notices: NoticeSummary[] }
  | { state: "error"; message: string };

const tones: TrackTone[] = ["blue", "mint", "orange", "coral"];

type LessonRow = { id: string; title: string; duration_minutes: number | null; order_index: number; status: string };
type ModuleRow = { id: string; order_index: number; lessons: LessonRow[] | null };
type TrackRow = { id: string; title: string; description: string | null; order_index: number; learning_modules: ModuleRow[] | null };
type EnrollmentRow = { track_id: string; learning_tracks: TrackRow | TrackRow[] | null };
type ProgressRow = { lesson_id: string; status: string; progress_percent: number | string | null; completed_at: string | null; last_watched_at: string | null };

export async function loadStudentOverview(userId: string): Promise<StudentOverview> {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return { state: "error", message: "A plataforma está sem conexão com o banco de dados." };

  const [enrollments, progress, certificates, notifications] = await Promise.all([
    supabase.from("track_enrollments")
      .select("track_id, learning_tracks(id, title, description, order_index, learning_modules(id, order_index, lessons(id, title, duration_minutes, order_index, status)))")
      .eq("user_id", userId),
    supabase.from("lesson_progress")
      .select("lesson_id, status, progress_percent, completed_at, last_watched_at")
      .eq("user_id", userId),
    supabase.from("certificates").select("id", { count: "exact", head: true }).eq("user_id", userId),
    supabase.from("notifications").select("id, title, message, read_at").eq("user_id", userId)
      .order("created_at", { ascending: false }).limit(4)
  ]);

  if (enrollments.error || progress.error || certificates.error || notifications.error) {
    return { state: "error", message: "Não foi possível carregar suas trilhas agora." };
  }

  const noticeList: NoticeSummary[] = (notifications.data ?? []).map((row) => ({
    id: row.id, title: row.title, message: row.message ?? undefined, unread: !row.read_at
  }));

  const rows = (enrollments.data ?? []) as unknown as EnrollmentRow[];
  const trackRows = rows.flatMap((row) => Array.isArray(row.learning_tracks) ? row.learning_tracks : row.learning_tracks ? [row.learning_tracks] : [])
    .sort((a, b) => a.order_index - b.order_index);
  if (!trackRows.length) return { state: "empty", source: "supabase", notices: noticeList };

  const progressByLesson = new Map(((progress.data ?? []) as ProgressRow[]).map((row) => [row.lesson_id, row]));
  let resume: (LessonSummary & { trackTitle: string; tone: TrackTone; watchedAt: number }) | undefined;

  const tracks = trackRows.map((track, index): TrackSummary => {
    const tone = tones[index % tones.length];
    const lessons = (track.learning_modules ?? [])
      .slice().sort((a, b) => a.order_index - b.order_index)
      .flatMap((module) => (module.lessons ?? []).filter((lesson) => lesson.status === "published")
        .sort((a, b) => a.order_index - b.order_index));
    const total = lessons.length;
    let completed = 0;
    let next: LessonSummary | undefined;

    lessons.forEach((lesson, position) => {
      const row = progressByLesson.get(lesson.id);
      const percent = Math.round(Number(row?.progress_percent ?? 0));
      if (row?.completed_at) { completed += 1; return; }
      if (row?.status === "awaiting_review") return;
      const summary = { id: lesson.id, title: lesson.title, durationMinutes: lesson.duration_minutes ?? 0, order: position + 1, total, percent };
      next ??= summary;
      const watchedAt = row?.last_watched_at ? Date.parse(row.last_watched_at) : 0;
      if (watchedAt && (!resume || watchedAt > resume.watchedAt)) resume = { ...summary, trackTitle: track.title, tone, watchedAt };
    });

    return {
      id: track.id, title: track.title, description: track.description ?? "", tone,
      totalLessons: total, completedLessons: completed,
      percent: total ? Math.round((completed / total) * 100) : 0,
      nextLesson: next
    };
  });

  const firstOpen = tracks.find((track) => track.nextLesson);
  const fallbackResume = firstOpen?.nextLesson ? { ...firstOpen.nextLesson, trackTitle: firstOpen.title, tone: firstOpen.tone } : undefined;

  return {
    state: "ready",
    source: "supabase",
    tracks,
    resume: resume ? { ...resume } : fallbackResume,
    certificates: certificates.count ?? 0,
    notices: noticeList
  };
}

// Usado no modo de prévia (sem banco), para apresentar a interface.
export function exampleStudentOverview(): StudentOverview {
  const tracks = learningTracks.map((track, index): TrackSummary => {
    const total = track.lessons.length;
    const completed = track.lessons.filter((lesson) => lesson.status === "completed").length;
    const nextIndex = track.lessons.findIndex((lesson) => lesson.status !== "completed");
    const next = nextIndex >= 0 ? track.lessons[nextIndex] : undefined;
    return {
      id: track.id, title: track.title, description: track.description, tone: tones[index % tones.length],
      totalLessons: total, completedLessons: completed, percent: track.progressPercent,
      nextLesson: next ? { id: next.id, title: next.title, durationMinutes: next.durationMinutes, order: nextIndex + 1, total, percent: next.status === "in_progress" ? 40 : 0 } : undefined
    };
  });
  const first = tracks[0];
  return {
    state: "ready",
    source: "exemplo",
    tracks,
    resume: first.nextLesson ? { ...first.nextLesson, trackTitle: first.title, tone: first.tone } : undefined,
    certificates: 0,
    notices: notices.slice(0, 3).map((title, index) => ({ id: String(index), title, unread: index === 0 }))
  };
}
