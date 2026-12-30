"use client";

import { ExternalLink, FileText, Headphones } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { buttonVariants } from "@/components/ui/button";
import { materialUrl, type Material } from "@/lib/data/course";
import { readJsonStorage, writeJsonStorage } from "@/lib/data/fallback";

export function Materials({ items }: { items: Material[] }) {
  if (!items.length) return null;
  return <section className="brand-card p-5 sm:p-6" aria-labelledby="materiais">
    <h2 id="materiais" className="text-card-title">Para ouvir, ler e guardar</h2>
    <ul className="mt-3 divide-y divide-[var(--border-soft)]">{items.map((item) => <li key={item.id} className="py-4"><MaterialRow item={item} /></li>)}</ul>
  </section>;
}

function MaterialRow({ item }: { item: Material }) {
  const file = useQuery({ queryKey: ["material", item.path], enabled: Boolean(item.path), staleTime: 50 * 60 * 1000, queryFn: () => materialUrl(item.path!) });
  const href = item.kind === "link" ? item.url : file.data;
  const Icon = item.kind === "audio" ? Headphones : item.kind === "pdf" ? FileText : ExternalLink;
  return <div className="flex min-w-0 flex-wrap items-center gap-3">
    <span className="workspace-icon shrink-0"><Icon size={19} aria-hidden="true" /></span>
    <div className="min-w-0 flex-1 basis-48">
      <p className="font-bold [overflow-wrap:anywhere]">{item.title}</p>
      {item.credit && <p className="text-sm text-[var(--muted)]">{item.credit}</p>}
    </div>
    {file.isError ? <p role="alert" className="text-sm">Arquivo indisponível agora.</p>
      : href && item.kind !== "audio" && <a href={href} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline" })}>{item.kind === "pdf" ? "Abrir PDF" : "Abrir"}<span className="sr-only"> {item.title} em nova aba</span></a>}
    {item.kind === "audio" && href && <Audio id={item.id} src={href} title={item.title} />}
    {item.transcript && <details className="w-full"><summary className="inline-action cursor-pointer text-sm">Ler a transcrição</summary><p className="mt-2 whitespace-pre-wrap">{item.transcript}</p></details>}
  </div>;
}

function Audio({ id, src, title }: { id: string; src: string; title: string }) {
  const player = useRef<HTMLAudioElement>(null);
  const key = `ecotuca:audio:${id}`;
  useEffect(() => {
    const audio = player.current;
    if (!audio) return;
    const resume = () => { audio.currentTime = readJsonStorage<number>(key, 0); };
    const remember = () => writeJsonStorage(key, audio.ended ? 0 : Math.floor(audio.currentTime));
    audio.addEventListener("loadedmetadata", resume, { once: true });
    audio.addEventListener("pause", remember);
    return () => { audio.removeEventListener("loadedmetadata", resume); audio.removeEventListener("pause", remember); };
  }, [key]);
  return <audio ref={player} controls preload="metadata" src={src} className="w-full" aria-label={title} />;
}
