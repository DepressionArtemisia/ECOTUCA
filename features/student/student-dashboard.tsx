"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Bell, Play, RotateCw } from "lucide-react";
import { useAuth } from "@/features/auth/auth-provider";
import { exampleStudentOverview, loadStudentOverview, type StudentOverview, type TrackTone } from "@/lib/data/student-overview";
import { getMediaAsset } from "@/lib/mock-data/media-assets";

const territory = getMediaAsset("visao-do-complexo");

const toneStyles: Record<TrackTone, { chip: string; bar: string; track: string }> = {
  blue: { chip: "bg-brand-blue text-white", bar: "bg-brand-blue", track: "bg-[#e6ecf6] dark:bg-white/10" },
  mint: { chip: "bg-brand-mint text-brand-brown", bar: "bg-brand-mint", track: "bg-[#ddf6f2] dark:bg-white/10" },
  orange: { chip: "bg-brand-orange text-brand-brown", bar: "bg-brand-orange", track: "bg-[#ffebdc] dark:bg-white/10" },
  coral: { chip: "bg-brand-coral text-brand-brown", bar: "bg-brand-coral", track: "bg-[#fbe3e2] dark:bg-white/10" }
};

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
}

export function StudentDashboard() {
  const { user, loading } = useAuth();
  const [overview, setOverview] = useState<StudentOverview | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setOverview(null);
    if (user.source === "demo" || !user.id) { setOverview(exampleStudentOverview()); return; }
    try {
      setOverview(await loadStudentOverview(user.id));
    } catch {
      setOverview({ state: "error", message: "Não foi possível carregar suas trilhas agora." });
    }
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  const firstName = user?.name?.split(" ")[0];

  return (
    <div className="workspace-grid">
      <header>
        <h1 className="display-2">{greeting()}{firstName ? `, ${firstName}` : ""}.</h1>
        <p className="mt-3 max-w-[55ch] text-lg text-[var(--muted)]">Retome a aula de onde parou e acompanhe cada trilha.</p>
      </header>

      {(loading || !overview) && <DashboardSkeleton />}

      {overview?.state === "error" && (
        <section className="brand-card flex flex-wrap items-center gap-4 p-6" role="alert">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold">{overview.message}</h2>
            <p className="mt-1 text-[var(--muted)]">Confira sua conexão e tente de novo. Se continuar, avise a coordenação.</p>
          </div>
          <button type="button" onClick={() => void load()} className="cta-secondary cta-compact"><RotateCw size={16} aria-hidden="true" /> Tentar de novo</button>
        </section>
      )}

      {overview?.state === "empty" && (
        <div className="grid gap-5 lg:grid-cols-3">
          <section className="brand-card p-6 lg:col-span-2" aria-labelledby="sem-trilha">
            <h2 id="sem-trilha" className="display-3">Sua turma ainda está sendo montada.</h2>
            <p className="mt-3 max-w-[48ch] text-[var(--muted)]">A coordenação matricula cada aluno aprovado em uma trilha. Assim que a sua matrícula sair, a primeira aula aparece aqui.</p>
            <Link href="/contato" className="text-link mt-5 inline-block">Falar com a coordenação</Link>
          </section>
          <Notices notices={overview.notices} />
        </div>
      )}

      {overview?.state === "ready" && (
        <>
          <div className="grid gap-5 lg:grid-cols-3">
            {overview.resume ? (
              <section className="brand-card grid overflow-hidden sm:grid-cols-2 lg:col-span-2" aria-labelledby="retomar">
                <div className="relative min-h-48">
                  <Image src={territory.src} alt="" fill sizes="(max-width: 639px) 100vw, 420px" className="object-cover" />
                </div>
                <div className="flex flex-col gap-3 p-6">
                  <span className={`self-start rounded-full px-3 py-1 text-sm font-bold ${toneStyles[overview.resume.tone].chip}`}>{overview.resume.trackTitle}</span>
                  <h2 id="retomar" className="text-2xl font-bold leading-tight">{overview.resume.title}</h2>
                  <p className="text-[var(--muted)]">Aula {overview.resume.order} de {overview.resume.total}{overview.resume.durationMinutes ? `, ${overview.resume.durationMinutes} min` : ""}</p>
                  <Bar value={overview.resume.percent} tone={overview.resume.tone} label="Progresso da aula" />
                  <Link href={`/app/aluno/aulas/${overview.resume.id}`} className="cta-primary mt-auto self-start"><Play size={17} aria-hidden="true" /> {overview.resume.percent > 0 ? "Continuar aula" : "Começar aula"}</Link>
                </div>
              </section>
            ) : (
              <section className="brand-card p-6 lg:col-span-2">
                <h2 className="display-3">Todas as aulas concluídas.</h2>
                <p className="mt-3 text-[var(--muted)]">Abra a trilha para emitir seu certificado ou acompanhar o que está com o professor.</p>
                <Link href="/app/aluno/trilhas" className="cta-primary cta-compact mt-4">Abrir minhas trilhas</Link>
              </section>
            )}
            <Notices notices={overview.notices} />
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <section className="brand-card p-6 lg:col-span-2" aria-labelledby="minhas-trilhas">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="minhas-trilhas" className="text-xl font-bold">Suas trilhas</h2>
                <Link href="/app/aluno/trilhas" className="text-link text-sm">Ver todas</Link>
              </div>
              <ul className="mt-5 grid gap-5">
                {overview.tracks.map((track) => (
                  <li key={track.id}>
                    <Link href={`/app/aluno/trilhas/${track.id}`} className="block rounded-lg focus-visible:outline-offset-4">
                      <div className="flex flex-wrap justify-between gap-2 font-bold"><span>{track.title}</span><span>{track.percent}%</span></div>
                      <Bar value={track.percent} tone={track.tone} label={`Progresso em ${track.title}`} />
                      <p className="mt-2 text-sm text-[var(--muted)]">{track.completedLessons} de {track.totalLessons} aulas concluídas</p>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
            <section className="flex flex-col justify-center rounded-[var(--radius-card)] border-2 border-dashed border-[var(--border-soft)] p-6" aria-labelledby="certificados">
              <h2 id="certificados" className="text-xl font-bold">{overview.certificates ? `${overview.certificates} certificado${overview.certificates > 1 ? "s" : ""}` : "Seu primeiro certificado aparece aqui"}</h2>
              <p className="mt-2 text-[var(--muted)]">{overview.certificates ? "Baixe e compartilhe quando quiser." : "Conclua todas as aulas de uma trilha para liberar."}</p>
              <Link href="/app/aluno/certificados" className="text-link mt-4 self-start">{overview.certificates ? "Ver certificados" : "Ver o que falta"}</Link>
            </section>
          </div>
          {overview.source === "exemplo" && <p className="text-sm text-[var(--muted)]">Prévia com conteúdo de exemplo. Com a conta conectada, esta tela mostra as suas trilhas.</p>}
        </>
      )}
    </div>
  );
}

function Bar({ value, tone, label }: { value: number; tone: TrackTone; label: string }) {
  const safe = Math.max(0, Math.min(100, value));
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={safe} aria-valuemin={0} aria-valuemax={100} className={`mt-2 h-2 rounded-full ${toneStyles[tone].track}`}>
      <div className={`h-full rounded-full ${toneStyles[tone].bar}`} style={{ width: `${safe}%` }} />
    </div>
  );
}

function Notices({ notices }: { notices: { id: string; title: string; message?: string; unread: boolean }[] }) {
  return (
    <section className="brand-card flex flex-col p-6" aria-labelledby="avisos">
      <h2 id="avisos" className="flex items-center gap-2 text-xl font-bold"><Bell size={19} aria-hidden="true" /> Avisos</h2>
      {notices.length ? (
        <ul className="mt-3 divide-y divide-[var(--border-soft)]">
          {notices.map((notice) => (
            <li key={notice.id} className="py-3">
              <p className={notice.unread ? "font-bold" : undefined}>{notice.title}</p>
              {notice.message && <p className="mt-1 text-sm text-[var(--muted)]">{notice.message}</p>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[var(--muted)]">Nenhum aviso por enquanto. Recados da coordenação e dos professores aparecem aqui.</p>
      )}
      <Link href="/app/notificacoes" className="text-link mt-auto pt-3 text-sm">Ver notificações</Link>
    </section>
  );
}

function DashboardSkeleton() {
  return (
    <div className="grid gap-5 lg:grid-cols-3" role="status">
      <span className="sr-only">Carregando seu painel…</span>
      <div className="h-64 animate-pulse rounded-[var(--radius-card)] bg-[var(--surface-alt)] lg:col-span-2" />
      <div className="h-64 animate-pulse rounded-[var(--radius-card)] bg-[var(--surface-alt)]" />
    </div>
  );
}
