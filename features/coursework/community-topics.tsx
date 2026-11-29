"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/auth-provider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { CourseworkState } from "./coursework-state";

export function CommunityTopics() {
  const { user } = useAuth();
  const topics = useQuery({
    queryKey: ["community-topics", user?.id],
    queryFn: async () => {
      const { data, error } = await createSupabaseBrowserClient()!.from("forum_topics")
        .select("id,title,content,category").eq("status", "published").order("created_at", { ascending: false }).limit(30);
      if (error) throw error;
      return data;
    }
  });
  return <section className="mx-auto max-w-5xl space-y-4">
    <header className="workspace-intro"><div><h1 className="text-display-lg">Comunidade</h1>
      <p className="mt-3 text-[var(--muted)]">Consulte os tópicos publicados na comunidade da ECOTUCA.</p>
    </div></header>
    {!topics.isSuccess ? <CourseworkState pending={!topics.isError} retry={() => void topics.refetch()} /> :
      topics.data.length ? topics.data.map((topic) => <article key={topic.id} className="brand-card p-5 [overflow-wrap:anywhere]">
        {topic.category && <p className="text-sm font-bold text-[var(--muted)]">{topic.category}</p>}
        <h2 className="text-card-title">{topic.title}</h2>
        {topic.content && <p className="mt-2 whitespace-pre-wrap">{topic.content}</p>}
      </article>) : <p className="brand-card p-5">Nenhum tópico publicado até agora.</p>}
  </section>;
}
