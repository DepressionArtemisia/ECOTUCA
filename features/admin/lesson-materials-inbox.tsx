"use client";

import { useCallback, useEffect, useState } from "react";
import { EcoButton } from "@/components/brand/eco-button";
import { downloadLessonMaterial, lessonMaterialName, listLessonMaterials, type LessonMaterial } from "@/lib/data/uploads";

const date = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

export function LessonMaterialsInbox() {
  const [items, setItems] = useState<LessonMaterial[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [downloadId, setDownloadId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setState("loading");
    setError("");
    try {
      setItems(await listLessonMaterials());
      setState("ready");
    } catch {
      setState("failed");
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function download(item: LessonMaterial) {
    setDownloadId(item.id);
    setError("");
    try {
      await downloadLessonMaterial(item);
    } catch {
      setError("Não foi possível baixar o PDF. Atualize a lista e tente novamente.");
    } finally {
      setDownloadId(null);
    }
  }

  return (
    <section className="brand-card space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-section-title">Materiais recebidos</h1>
          <p className="mt-2 text-[var(--muted)]">Consulte os PDFs mais recentes enviados pelos professores para revisão.</p>
        </div>
        <EcoButton variant="outline" disabled={state === "loading"} onClick={() => void load()}>Atualizar lista</EcoButton>
      </div>
      {error && <p role="alert" className="text-sm">{error}</p>}
      {state === "loading" && <p role="status">Carregando materiais…</p>}
      {state === "failed" && <p role="alert">Não foi possível carregar os materiais. Tente atualizar a lista.</p>}
      {state === "ready" && (items.length === 0 ? <p>Nenhum PDF recebido até agora.</p> : (
        <ul className="divide-y divide-[var(--control-border)]">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <h2 className="font-bold">{lessonMaterialName(item)}</h2>
                <p className="text-sm text-[var(--muted)]">Recebido em {date.format(new Date(item.created_at))}{item.file_size ? ` · ${Math.ceil(item.file_size / 1024)} KB` : ""}</p>
              </div>
              <EcoButton variant="outline" disabled={downloadId !== null} onClick={() => void download(item)}>{downloadId === item.id ? "Baixando…" : "Baixar PDF"}</EcoButton>
            </li>
          ))}
        </ul>
      ))}
    </section>
  );
}
