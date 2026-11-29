"use client";

import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/features/auth/auth-provider";
import { CourseworkState } from "@/features/coursework/coursework-state";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function TrackDirectory() {
  const { user } = useAuth();
  const tracks = useQuery({
    queryKey: ["admin-track-directory", user?.id],
    queryFn: async () => {
      const { data, error } = await createSupabaseBrowserClient()!.from("learning_tracks")
        .select("id,title,description,status,learning_modules(lessons(id,status))").order("order_index");
      if (error) throw error;
      return data;
    }
  });
  return <section className="mx-auto max-w-6xl space-y-4">
    <header className="workspace-intro"><div>
      <h1 className="text-display-lg">Trilhas da formação</h1>
      <p className="mt-3 text-[var(--muted)]">Consulte as trilhas cadastradas e a situação das aulas.</p>
    </div></header>
    {!tracks.isSuccess ? <CourseworkState pending={!tracks.isError} retry={() => void tracks.refetch()} /> :
      tracks.data.length ? <ul className="grid gap-4 md:grid-cols-2">{tracks.data.map((track) => {
        const lessons = track.learning_modules.flatMap((module) => module.lessons);
        const published = lessons.filter((lesson) => lesson.status === "published").length;
        return <li key={track.id} className="brand-card min-w-0 p-5 [overflow-wrap:anywhere]">
          <Badge tone={track.status === "published" ? "mint" : "yellow"}>{track.status === "published" ? "Publicada" : "Indisponível para os alunos"}</Badge>
          <h2 className="text-card-title mt-3">{track.title}</h2>
          {track.description && <p className="mt-2 text-[var(--muted)]">{track.description}</p>}
          <p className="mt-3 text-sm">{published} de {lessons.length} {lessons.length === 1 ? "aula publicada" : "aulas publicadas"}</p>
        </li>;
      })}</ul> : <p className="brand-card p-5">Nenhuma trilha cadastrada até agora.</p>}
  </section>;
}
