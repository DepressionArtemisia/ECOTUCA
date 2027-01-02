"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import { EcoButton } from "@/components/brand/eco-button";
import { lessonParts } from "@/lib/lesson-parts";
import { Markdown } from "./markdown";

const storageKey = (lessonId: string) => `ecotuca-leitura:${lessonId}`;
const remembered = (lessonId: string) => { try { return Number(localStorage.getItem(storageKey(lessonId))) || 1; } catch { return 1; } };

/** Leitura em partes: o aluno abre a seguinte quando termina a atual. Com `stepped` falso, a aula aparece inteira. */
export function useReading(lessonId: string, content: string | null, stepped: boolean) {
  const [parts] = useState(() => lessonParts(content ?? ""));
  const [shown, setShown] = useState(() => stepped && parts.length > 2 ? Math.min(remembered(lessonId), parts.length) : parts.length);
  function open(count: number) {
    setShown(count);
    try { localStorage.setItem(storageKey(lessonId), String(count)); } catch { /* sem armazenamento, a leitura recomeça do início */ }
  }
  return { parts, shown, done: shown >= parts.length, next: () => open(shown + 1), all: () => open(parts.length) };
}

export function Reading({ reading, content }: { reading: ReturnType<typeof useReading>; content: string }) {
  const { parts, shown, done } = reading;
  const latest = useRef<HTMLDivElement>(null);
  const previous = useRef(shown);
  useEffect(() => {
    if (shown === previous.current + 1) {
      latest.current?.focus({ preventScroll: true });
      latest.current?.scrollIntoView({ block: "start" });
    }
    previous.current = shown;
  }, [shown]);

  if (parts.length < 2) return <div className="lesson-text" id="leitura"><Markdown>{content}</Markdown></div>;
  return <div className="lesson-text" id="leitura">
    {parts.slice(0, shown).map((part, index) => <div key={index} ref={index === shown - 1 ? latest : undefined} tabIndex={-1} className="reading-part"><Markdown>{part}</Markdown></div>)}
    {!done && <div className="reading-next">
      <EcoButton size="lg" onClick={reading.next}>Continuar <ArrowDown size={18} aria-hidden="true" /></EcoButton>
      <p><span className="font-bold">Parte {shown} de {parts.length}</span> <button type="button" className="text-link" onClick={reading.all}>Ver a aula inteira</button></p>
    </div>}
  </div>;
}
