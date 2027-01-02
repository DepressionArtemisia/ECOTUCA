"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Casa } from "@/components/brand/casa";
import { HouseRow } from "@/components/brand/house-row";
import { buttonVariants } from "@/components/ui/button";
import { houseShape, isLit, lessonsOf, moduleDone, moduleName, moduleTone } from "@/lib/course-path";
import type { Course } from "@/lib/data/course";

/** Chegada: aparece quando a pessoa termina uma etapa. No fim do trecho, mostra a rua inteira acesa. */
export function Arrival({ course, lessonId, base, onClose }: { course: Course; lessonId: string; base: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);

  const steps = lessonsOf(course);
  const next = steps[steps.findIndex(({ id }) => id === lessonId) + 1];
  const index = course.modules.findIndex((module) => module.lessons.some(({ id }) => id === lessonId));
  const stretch = course.modules[index];
  const position = stretch.lessons.findIndex(({ id }) => id === lessonId);
  const done = moduleDone(stretch);
  const after = course.modules[index + 1];
  const sent = stretch.lessons[position].state === "awaiting_review";
  const lit = steps.filter(isLit).length;
  return <dialog ref={dialog} className="arrival" aria-labelledby="chegada" onClose={onClose}>
    {done ? <HouseRow module={stretch} index={index} tone={moduleTone(index)} /> : <Casa tone={moduleTone(index)} shape={houseShape(index, position)} lit className="arrival-house" />}
    <h2 id="chegada">{course.ready ? "Você chegou ao alto do morro!" : done ? `${stretch.title}: rua inteira acesa` : sent ? "Enviado ao professor" : lit === 1 ? "Sua primeira casa acendeu" : "Mais uma casa acesa"}</h2>
    <p className="mx-auto mt-3 max-w-[34ch] text-lg">
      {course.ready ? "Todas as etapas estão concluídas. Seu certificado espera por você."
        : done && after ? `Agora começa ${moduleName(course, index + 1).replace("Trecho", "o trecho")}, ${after.title}. ${after.description ?? ""}`
          : sent ? "Você recebe um aviso quando a devolutiva chegar. Enquanto isso, pode seguir." : `${lit} de ${steps.length} casas acesas.${next ? ` Próxima: ${next.title}.` : ""}`}
    </p>
    <div className="mt-6 flex flex-col items-center gap-3">
      {course.ready ? <Link href={`${base}/trilhas/${course.id}#certificado`} className={buttonVariants({ size: "lg" })}>Ver meu certificado</Link>
        : next && next.state !== "locked" ? <Link href={`${base}/aulas/${next.id}`} className={buttonVariants({ size: "lg" })}>{done ? "Começar o próximo trecho" : "Ir para a próxima"}</Link>
          : <Link href={`${base}/trilhas/${course.id}`} className={buttonVariants({ size: "lg" })}>Ver a trilha</Link>}
      <button type="button" className="text-link min-h-11" onClick={() => dialog.current?.close()}>Ficar nesta página</button>
    </div>
  </dialog>;
}
