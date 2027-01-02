import { casaTones, type CasaTone } from "@/components/brand/casa";
import type { Course, CourseLesson, CourseModule } from "@/lib/data/course";

export const lessonsOf = (course: Course) => course.modules.flatMap((module) => module.lessons);
export const isLit = (lesson: CourseLesson) => lesson.state === "completed" || lesson.state === "awaiting_review";
export const moduleTone = (index: number): CasaTone => casaTones[index % casaTones.length];
export const houseShape = (module: number, index: number) => (module * 2 + index * 3) % 5;
/** Contraste do texto sobre a cor do trecho. */
export const toneInk: Record<CasaTone, string> = { coral: "#3A1A16", yellow: "#3A1A16", blue: "#FFFFFF", orange: "#3A1A16", mint: "#3A1A16" };

/** Próxima etapa do aluno. Quando só faltam opcionais, aponta para elas. */
export function nextLesson(course: Course) {
  const lessons = lessonsOf(course);
  return lessons.find((lesson) => lesson.state === "open" && lesson.is_required) ?? lessons.find((lesson) => lesson.state === "open");
}

/** A abertura do curso não recebe número: o texto das aulas conta a partir do trecho seguinte. */
export function moduleName(course: Course, index: number) {
  const opening = /^(ponto de encontro|abertura|boas-vindas)$/i.test(course.modules[0]?.title.trim() ?? "");
  const number = opening ? index : index + 1;
  return number ? `Trecho ${number}` : "Abertura";
}
/** O aluno, o professor e a coordenação contam igual: só etapas obrigatórias já concluídas. Opcional aparece à parte. */
export const progressText = (course: Course) => `${course.completed} de ${course.total} etapas concluídas`;
export function stepCount(lessons: Pick<CourseLesson, "is_required">[]) {
  const required = lessons.filter((lesson) => lesson.is_required).length;
  const optional = lessons.length - required;
  return `${required} ${required === 1 ? "etapa" : "etapas"}${optional ? ` e ${optional} ${optional === 1 ? "opcional" : "opcionais"}` : ""}`;
}
export const moduleDone = (module: CourseModule) => module.lessons.filter((lesson) => lesson.is_required).every((lesson) => lesson.state === "completed");
