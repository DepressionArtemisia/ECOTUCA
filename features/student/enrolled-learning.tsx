"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EcoButton } from "@/components/brand/eco-button";
import { buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/features/auth/auth-provider";
import { EcoVideoPlayer } from "@/features/video/eco-video-player";
import { loadEnrolledTracks } from "@/lib/data/lessons";

type Tracks = Awaited<ReturnType<typeof loadEnrolledTracks>>;

export function EnrolledLearning({ trackId, lessonId }: { trackId?: string; lessonId?: string }) {
  const { user } = useAuth();
  const userId = user?.id;
  const [tracks, setTracks] = useState<Tracks | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    setTracks(null);
    setFailed(false);
    loadEnrolledTracks(userId, lessonId).then((items) => { if (active) setTracks(items); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [userId, lessonId, attempt]);

  if (!userId) return <p className="brand-card p-5">Entre com uma conta de aluno para consultar as trilhas da sua matrícula.</p>;
  if (failed) return <section className="brand-card p-5"><p role="alert">Não foi possível carregar as trilhas.</p><EcoButton className="mt-3" variant="outline" onClick={() => setAttempt((value) => value + 1)}>Tentar novamente</EcoButton></section>;
  if (!tracks) return <p role="status">Carregando suas trilhas…</p>;

  const track = trackId ? tracks.find((entry) => entry.id === trackId)
    : lessonId ? tracks.find((entry) => entry.lessons.some((lesson) => lesson.id === lessonId)) : undefined;
  const lesson = track?.lessons.find((entry) => entry.id === lessonId);

  if ((trackId && !track) || (lessonId && !lesson)) {
    return <section className="brand-card p-5"><h1 className="text-section-title">Conteúdo indisponível</h1><p className="mt-2 text-[var(--muted)]">Confira as aulas e trilhas disponíveis na sua matrícula.</p><Link className="inline-action mt-3" href="/app/aluno/trilhas">Ver minhas trilhas</Link></section>;
  }
  if (track && lesson) {
    const next = track.lessons[track.lessons.indexOf(lesson) + 1];
    const video = lesson.video_provider === "youtube" && lesson.video_id && /^[A-Za-z0-9_-]{11}$/.test(lesson.video_id);
    return (
      <section className="mx-auto max-w-5xl space-y-5">
        <header className="workspace-intro">
          <div>
            <Link href={`/app/aluno/trilhas/${track.id}`} className="inline-action text-sm">Voltar à trilha</Link>
            <h1 className="text-display-lg mt-2">{lesson.title}</h1>
            {lesson.description && <p className="mt-3 text-[var(--muted)]">{lesson.description}</p>}
          </div>
        </header>
        {video && lesson.video_id && <EcoVideoPlayer key={lesson.id} lessonId={lesson.id} title={lesson.title} videoId={lesson.video_id} userId={userId} durationSeconds={lesson.video_duration_seconds ?? (lesson.duration_minutes ?? 0) * 60} />}
        {lesson.content && <article className="brand-card whitespace-pre-wrap p-5 [overflow-wrap:anywhere]">{lesson.content}</article>}
        {!video && !lesson.content && <p className="brand-card p-5">Esta aula ainda está sem material disponível.</p>}
        {next && <Link href={`/app/aluno/aulas/${next.id}`} className={buttonVariants()}>Próxima aula</Link>}
      </section>
    );
  }
  return (
    <section className="mx-auto max-w-5xl space-y-4">
      <h1 className="text-display-lg">{track?.title ?? "Minhas trilhas"}</h1>
      {track?.description && <p className="text-[var(--muted)]">{track.description}</p>}
      {track ? (track.lessons.length ? track.lessons.map((item) => (
        <article key={item.id} className="brand-card p-5">
          <h2 className="text-card-title">{item.title}</h2>
          <Link href={`/app/aluno/aulas/${item.id}`} className="inline-action mt-2">Abrir aula</Link>
        </article>
      )) : <p role="status">Ainda não há aulas publicadas nesta trilha.</p>) : (tracks.length ? tracks.map((entry) => (
        <article key={entry.id} className="brand-card p-5">
          <h2 className="text-card-title">{entry.title}</h2>
          {entry.description && <p className="mt-2 text-[var(--muted)]">{entry.description}</p>}
          <Link href={`/app/aluno/trilhas/${entry.id}`} className="inline-action mt-2">Ver aulas</Link>
        </article>
      )) : <p role="status">Você ainda não tem trilhas disponíveis.</p>)}
    </section>
  );
}
