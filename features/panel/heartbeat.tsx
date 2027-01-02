"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/features/auth/auth-provider";
import { markNoticesRead } from "@/lib/data/account-records";
import { isUuid } from "@/lib/data/course";
import { sendHeartbeat, type Heartbeat } from "@/lib/data/panels";
import "./panel.css";

const idleAfter = 10 * 60 * 1000;

// Marca presença e tempo de estudo, e traz na hora avisos novos e mudanças de acesso feitas pela coordenação.
export function PlatformHeartbeat() {
  const { user } = useAuth();
  const pathname = usePathname();
  const cache = useQueryClient();
  const [notice, setNotice] = useState<NonNullable<Heartbeat["notice"]> | null>(null);
  const seen = useRef<string | null>(null);
  const live = user?.source === "supabase";
  const status = user?.status;
  const role = user?.role;
  const lessonId = /^\/app\/aluno\/aulas\/([^/]+)/.exec(pathname)?.[1] ?? null;

  useEffect(() => {
    if (!live) return;
    let active = true;
    let lastInput = Date.now();
    const touch = () => { lastInput = Date.now(); };
    async function beat() {
      if (document.hidden) return;
      // Um vídeo em tela recebe o foco da página; sem foco nem toque por dez minutos, o tempo para de contar.
      const present = Date.now() - lastInput < idleAfter || document.activeElement?.tagName === "IFRAME";
      try {
        const pulse = await sendHeartbeat(present && lessonId && isUuid(lessonId) ? lessonId : null);
        if (!active) return;
        if (pulse.status !== status || (pulse.role && pulse.role !== role)) { window.location.assign("/app"); return; }
        const latest = pulse.notice;
        if (latest && (!seen.current || latest.created_at > seen.current)) {
          // O primeiro retorno só marca o ponto de partida: avisos antigos ficam no sino.
          const fresh = Date.now() - Date.parse(latest.created_at) < 90000;
          if (seen.current !== null || fresh) setNotice(latest);
          void cache.invalidateQueries({ queryKey: ["unread-notices"] });
          void cache.invalidateQueries({ queryKey: ["account-notices"] });
        }
        if (latest && latest.created_at > (seen.current ?? "")) seen.current = latest.created_at;
        else seen.current ??= "";
      } catch {
        // Sem rede ou sem a atualização do banco, a página segue normal.
      }
    }
    void beat();
    const timer = window.setInterval(() => void beat(), lessonId ? 30000 : 15000);
    const visible = () => { if (!document.hidden) { touch(); void beat(); } };
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("pointerdown", touch, { passive: true });
    window.addEventListener("keydown", touch);
    window.addEventListener("scroll", touch, { passive: true, capture: true });
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("pointerdown", touch);
      window.removeEventListener("keydown", touch);
      window.removeEventListener("scroll", touch, { capture: true });
    };
  }, [live, status, role, lessonId, cache]);

  // Trocar de página também fecha o aviso.
  useEffect(() => setNotice(null), [pathname]);

  // O aviso sai sozinho para não cobrir botões no celular. Ele continua no sino.
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 10000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // Fechar ou abrir conta como lido; quem só deixou passar continua com o aviso no sino.
  function dismiss(id: string) {
    setNotice(null);
    void markNoticesRead(user!.id!, id).then(() => cache.invalidateQueries({ queryKey: ["unread-notices"] })).catch(() => {});
  }

  return <div aria-live="polite" className="notice-dock">{notice && pathname !== "/app/notificacoes" && <div className="notice-toast">
    <div className="min-w-0 flex-1"><p className="font-bold">{notice.title}</p>{notice.message && <p className="mt-1 text-sm">{notice.message}</p>}
      <Link href={notice.href?.startsWith("/app/") ? notice.href : "/app/notificacoes"} onClick={() => dismiss(notice.id)} className="inline-action text-sm underline">Abrir</Link></div>
    <button type="button" className="icon-control" onClick={() => dismiss(notice.id)} aria-label="Fechar aviso"><X size={17} aria-hidden="true" /></button>
  </div>}</div>;
}
