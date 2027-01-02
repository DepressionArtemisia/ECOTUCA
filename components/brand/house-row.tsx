import type { CSSProperties } from "react";
import { Casa } from "@/components/brand/casa";
import { houseShape, isLit, moduleTone } from "@/lib/course-path";
import type { CourseModule } from "@/lib/data/course";
import { cn } from "@/lib/utils";

/** As etapas de um trecho em fila. Casa acesa é etapa concluída. */
export function HouseRow({ module, index, small, tone }: { module: CourseModule; index: number; small?: boolean; tone?: ReturnType<typeof moduleTone> }) {
  const lit = module.lessons.filter(isLit).length;
  return <span className={cn("house-row", small && "house-row-small")} role="img" aria-label={`${lit} de ${module.lessons.length} casas acesas`}>
    {module.lessons.map((lesson, position) => <span key={lesson.id} style={{ "--i": position } as CSSProperties}>
      <Casa tone={tone ?? moduleTone(index)} shape={houseShape(index, position)} lit={isLit(lesson)} dim={!isLit(lesson)} /></span>)}
  </span>;
}
