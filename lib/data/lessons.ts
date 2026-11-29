import { learningTracks } from "@/lib/mock-data/ecotuca";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export type PublishedLesson = {
  id: string; title: string; description: string | null; content: string | null;
  video_id: string | null; video_provider: string | null; video_duration_seconds: number | null;
  duration_minutes: number | null; status: string; order_index: number;
};

type EnrolledTrackRow = {
  id: string; title: string; description: string | null; order_index: number; status: string;
  learning_modules: { order_index: number; lessons: PublishedLesson[] | null }[] | null;
};

export async function loadEnrolledTracks(userId: string) {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("A conexão com a plataforma está indisponível.");
  const { data, error } = await supabase.from("track_enrollments")
    .select("learning_tracks!inner(id, title, description, order_index, status, learning_modules(order_index, lessons(id, title, description, content, video_id, video_provider, video_duration_seconds, duration_minutes, status, order_index)))")
    .eq("user_id", userId)
    .eq("learning_tracks.status", "published");
  if (error) throw error;
  return (data ?? []).flatMap(({ learning_tracks: tracks }) => Array.isArray(tracks) ? tracks : tracks ? [tracks] : [])
    .map((track: EnrolledTrackRow) => ({
      id: track.id,
      title: track.title,
      description: track.description,
      order: track.order_index,
      lessons: [...(track.learning_modules ?? [])].sort((a, b) => a.order_index - b.order_index)
        .flatMap((module) => (module.lessons ?? []).filter((lesson) => lesson.status === "published").sort((a, b) => a.order_index - b.order_index))
    })).sort((a, b) => a.order - b.order);
}

export function getMockLessonById(id: string) {
  return learningTracks.flatMap((track) => track.lessons).find((lesson) => lesson.id === id);
}
