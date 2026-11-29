import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export type AdminCount = { key: string; label: string; value: number; detail: string; href?: string; tone: "yellow" | "coral" | "blue" | "mint" | "orange" };

export type AdminOverview = { state: "ready"; counts: AdminCount[] } | { state: "error"; message: string };

// Contagens reais, sujeitas ao RLS: só a coordenação (is_admin) enxerga o total.
export async function loadAdminOverview(): Promise<AdminOverview> {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) return { state: "error", message: "A plataforma está sem conexão com o banco de dados." };

  const count = (table: string, filter?: (query: ReturnType<typeof base>) => ReturnType<typeof base>) => {
    const query = base(table);
    return filter ? filter(query) : query;
  };
  function base(table: string) {
    return supabase!.from(table).select("id", { count: "exact", head: true });
  }

  const results = await Promise.all([
    count("signup_applications", (q) => q.eq("status", "pending")),
    count("profiles", (q) => q.eq("status", "pending")),
    count("profiles", (q) => q.eq("role", "student").eq("status", "approved")),
    count("profiles", (q) => q.eq("role", "teacher").eq("status", "approved")),
    count("track_enrollments"),
    count("certificates")
  ]);

  if (results.some((result) => result.error)) {
    return { state: "error", message: "Não foi possível carregar os números da plataforma agora." };
  }
  const [applications, pendingProfiles, students, teachers, enrollments, certificates] = results.map((result) => result.count ?? 0);

  return {
    state: "ready",
    counts: [
      { key: "inscricoes", label: "Inscrições para analisar", value: applications + pendingProfiles, detail: "Enviadas pelo site e perfis pendentes", href: "/app/admin/aprovacoes", tone: "coral" },
      { key: "alunos", label: "Alunos com acesso", value: students, detail: "Perfis de aluno aprovados", href: "/app/admin/usuarios", tone: "blue" },
      { key: "professores", label: "Professores com acesso", value: teachers, detail: "Perfis de professor aprovados", href: "/app/admin/usuarios", tone: "orange" },
      { key: "matriculas", label: "Matrículas em trilhas", value: enrollments, detail: "Somando todas as trilhas", tone: "mint" },
      { key: "certificados", label: "Certificados emitidos", value: certificates, detail: "Desde o início da plataforma", tone: "yellow" }
    ]
  };
}
