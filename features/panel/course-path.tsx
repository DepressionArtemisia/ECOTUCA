import type { CourseStep } from "@/lib/data/panels";
import { count, num, percent } from "./format";

const kinds: Record<string, string> = { review: "Revisão", exam: "Prova", project: "Projeto" };

// Quem concluiu a etapa anterior e ainda não esta. Etapa que a turma costuma pular (menos gente que na seguinte) fica fora.
export function WaitingSteps({ data }: { data: { students: number; steps: CourseStep[] } }) {
  const required = data.steps.filter((step, index) => !data.steps.slice(index + 1).some(({ completed }) => completed > step.completed));
  const waiting = required.map((step, index) => ({ ...step, here: (index ? required[index - 1].completed : data.students) - step.completed }))
    .filter(({ here }) => here > (data.students < 10 ? 0 : 1)).sort((a, b) => b.here - a.here).slice(0, 5);
  if (!waiting.length) return null;
  return <section aria-labelledby="parada"><h2 id="parada" className="text-section-title">Onde mais alunos estão agora</h2>
    <p className="mb-3 mt-1 max-w-[65ch] text-[var(--muted)]">Chegaram até esta etapa e ainda não concluíram. Se o número não diminui, vale explicar o assunto de outro jeito ou escrever para a turma.</p>
    <ol className="path-list" data-wide="">{waiting.map((step) => <li key={step.id}><span className="min-w-0">{step.title}{kinds[step.kind] && <small> ({kinds[step.kind]})</small>} <small className="block">{step.module}</small></span>
      <span className="path-bar" aria-hidden="true"><i style={{ width: `${percent(step.here, data.students)}%` }} /></span><span className="path-value">{count(step.here, "aluno", "alunos")}</span></li>)}</ol></section>;
}

// Barras de uma cor só: o comprimento é a parte da turma que passou pela etapa.
export function CoursePath({ data, detailed = false }: { data: { students: number; steps: CourseStep[] }; detailed?: boolean }) {
  if (!data.steps.length) return <p className="panel-empty">Nenhuma etapa publicada neste curso.</p>;
  const modules = [...new Map(data.steps.map((step) => [step.module_id, step.module]))];
  // Abre o primeiro módulo que a turma ainda não fechou.
  const current = data.steps.find(({ completed }) => completed < data.students)?.module_id;
  return <div>{modules.map(([id, title]) => {
    const list = data.steps.filter(({ module_id }) => module_id === id);
    const passed = list.length && data.students ? Math.round(list.reduce((sum, step) => sum + step.completed, 0) / (list.length * data.students) * 100) : 0;
    return <details key={id} className="step-module" open={id === current || undefined}><summary><strong>{title}</strong><span>{passed}% feito</span></summary>
      <ul className="path-list">{list.map((step) => <li key={step.id}>
        <span className="min-w-0">{step.title}{kinds[step.kind] && <small> ({kinds[step.kind]})</small>}</span>
        <span className="path-bar" aria-hidden="true"><i style={{ width: `${percent(step.completed, data.students)}%` }} /></span>
        <span className="path-value">{step.completed} de {data.students}</span>
        {detailed && <small className="path-facts">{[step.minutes !== null && `${num(Number(step.minutes))} min por aluno`, step.attempts !== null && Number(step.attempts) > 0 && `${num(Number(step.attempts))} ${Number(step.attempts) === 1 ? "tentativa" : "tentativas"} em média`,
          step.score !== null && `nota média ${Number(step.score)}%`, step.started > step.completed && `${count(step.started - step.completed, "parou aqui", "pararam aqui")}`].filter(Boolean).join(", ") || "Ainda sem registros"}</small>}
      </li>)}</ul></details>;
  })}</div>;
}
