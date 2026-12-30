import { z } from "zod";

// Validação do pacote ecotuca-course/1, usada no painel e em scripts/validate-course.ts.
// O banco repete as regras que protegem os dados.
const ref = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "use letras minúsculas, números e hífen");
const text = z.string().trim().min(1, "campo vazio");
const item = z.object({ id: z.string().min(1), text });
const items = z.array(item).min(1).refine((list) => new Set(list.map(({ id }) => id)).size === list.length, "id repetido");
const wordCount = z.number().int().min(1).max(3000);

const shapes = {
  single_choice: [z.object({ options: items }), z.object({ correct: z.string(), feedback: z.record(z.string(), z.string()).optional() })],
  multiple_choice: [z.object({ options: items }), z.object({ correct: z.array(z.string()).min(1) })],
  true_false: [z.object({ statements: items }), z.object({ values: z.record(z.string(), z.boolean()) })],
  ordering: [z.object({ items }), z.object({ order: z.array(z.string()).min(2) })],
  matching: [z.object({ left: items, right: items }), z.object({ pairs: z.record(z.string(), z.string()) })],
  classify: [z.object({ left: items, right: items }), z.object({ pairs: z.record(z.string(), z.string()) })],
  fill_blank: [z.object({ text, bank: z.array(z.string()).optional() }), z.object({ blanks: z.record(z.string(), z.array(z.string()).min(1)) })],
  scenario: [z.object({ start: z.string(), nodes: z.array(z.object({ id: z.string(), text, choices: z.array(item.extend({ next: z.string() })) })).min(2) }),
    z.object({ choices: z.record(z.string(), z.object({ score: z.number().min(0).max(1), feedback: z.string().optional() })) })],
  checklist: [z.object({ items }), z.any()],
  reflection: [z.object({ min_words: wordCount.optional() }), z.any()],
  open_text: [z.object({ min_words: wordCount.optional(), criteria: z.array(z.string()).optional() }), z.any()]
} as const;
type Kind = keyof typeof shapes;
const freeTypes: Kind[] = ["checklist", "reflection", "open_text"];

const same = (a: string[], b: string[]) => a.length === b.length && new Set([...a, ...b]).size === a.length;
const ids = (list: { id: string }[]) => list.map(({ id }) => id);

/* eslint-disable @typescript-eslint/no-explicit-any -- as formas já foram conferidas pelos esquemas acima */
function keyProblem(type: Kind, config: any, answer: any): string | null {
  switch (type) {
    case "single_choice": return ids(config.options).includes(answer.correct) ? null : "a resposta certa não está nas opções";
    case "multiple_choice": return answer.correct.every((id: string) => ids(config.options).includes(id)) ? null : "há resposta certa fora das opções";
    case "true_false": return same(ids(config.statements), Object.keys(answer.values)) ? null : "o gabarito não cobre todas as afirmações";
    case "ordering": return !same(ids(config.items), answer.order) ? "a ordem não usa todos os itens"
      : ids(config.items).join("|") === answer.order.join("|") ? "os itens já aparecem na ordem certa: embaralhe config.items" : null;
    case "matching": case "classify": return !same(ids(config.left), Object.keys(answer.pairs)) ? "o gabarito não cobre todos os itens"
      : Object.values(answer.pairs).every((id) => ids(config.right).includes(id as string)) ? null : "há par que não existe em right";
    case "fill_blank": return same([...config.text.matchAll(/\{\{(\w+)\}\}/g)].map((match: RegExpMatchArray) => match[1]), Object.keys(answer.blanks)) ? null : "as lacunas do texto e do gabarito não batem";
    case "scenario": {
      const nodes = new Map<string, any>(config.nodes.map((node: any) => [node.id, node]));
      if (nodes.size !== config.nodes.length) return "nó repetido";
      if (!nodes.get(config.start)?.choices.length) return "o nó inicial não existe ou não tem escolhas";
      const choices = config.nodes.flatMap((node: any) => ids(node.choices));
      if (!same(choices, Object.keys(answer.choices))) return "as escolhas e o gabarito não batem, ou há id repetido";
      const walk = (id: string, seen: string[]): string | null => {
        const node = nodes.get(id);
        if (!node) return `o nó ${id} não existe`;
        if (seen.includes(id)) return `o caso volta ao nó ${id}`;
        for (const choice of node.choices) { const problem = walk(choice.next, [...seen, id]); if (problem) return problem; }
        return null;
      };
      return walk(config.start, []);
    }
    default: return null;
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const activity = z.strictObject({
  ref, type: z.enum(Object.keys(shapes) as [Kind, ...Kind[]]), title: text, prompt: z.string().nullish(), config: z.unknown().optional(), answer: z.unknown().optional(),
  explanation: z.string().nullish(), required: z.boolean().optional(), requires_review: z.boolean().optional(), critical: z.boolean().optional(),
  min_score: z.number().int().min(0).max(100).optional()
}).superRefine((value, context) => {
  const add = (message: string) => context.addIssue({ code: "custom", message: `${value.ref}: ${message}` });
  const [config, answer] = shapes[value.type];
  const parsedConfig = config.safeParse(value.config ?? {});
  const parsedAnswer = answer.safeParse(value.answer);
  if (!parsedConfig.success) add(`config de ${value.type} incompleto (${parsedConfig.error.issues[0].path.join(".")})`);
  if (!parsedAnswer.success) add(`gabarito de ${value.type} incompleto (${parsedAnswer.error.issues[0].path.join(".")})`);
  if (parsedConfig.success && parsedAnswer.success) { const problem = keyProblem(value.type, parsedConfig.data, parsedAnswer.data); if (problem) add(problem); }
  if (value.requires_review && value.type !== "open_text") add("só open_text pode exigir avaliação do professor");
});
const lesson = z.strictObject({
  ref, kind: z.enum(["lesson", "review", "exam", "project"]).default("lesson"), title: text, description: z.string().nullish(), content: z.string().nullish(),
  duration_minutes: z.number().int().min(0).nullish(), required: z.boolean().optional(), passing_score: z.number().int().min(0).max(100).optional(),
  retry_minutes: z.number().int().min(0).max(10080).optional(), video_id: z.string().regex(/^[A-Za-z0-9_-]{11}$/).nullish(), video_duration_seconds: z.number().int().nullish(),
  materials: z.array(z.strictObject({ ref, kind: z.literal("link"), title: text, url: z.url({ protocol: /^https$/ }), credit: z.string().nullish() })).default([]),
  activities: z.array(activity).default([])
}).superRefine((value, context) => {
  const add = (message: string) => context.addIssue({ code: "custom", message: `${value.ref}: ${message}` });
  if (value.kind === "exam" && !value.activities.length) add("a prova não tem questões");
  if (value.kind === "exam" && value.activities.some(({ type }) => freeTypes.includes(type))) add("a prova só aceita correção automática");
  if (value.kind !== "exam" && !value.content && !value.activities.length && !value.video_id) add("etapa sem conteúdo");
});
export const coursePackage = z.strictObject({
  format: z.literal("ecotuca-course/1"),
  track: z.strictObject({ ref, title: text, description: z.string().nullish(), category: z.string().nullish(), difficulty: z.string().nullish(),
    estimated_hours: z.number().min(0).max(2000).optional(), sequential: z.boolean().optional(), certificate: z.boolean().optional() }),
  modules: z.array(z.strictObject({ ref, title: text, description: z.string().nullish(), lessons: z.array(lesson).min(1) })).min(1)
}).superRefine((value, context) => {
  const seen = new Set<string>(["track"]);
  for (const entry of value.modules.flatMap((module) => [module, ...module.lessons.flatMap((step) => [step, ...step.activities, ...step.materials])])) {
    if (seen.has(entry.ref)) context.addIssue({ code: "custom", message: `ref repetido: ${entry.ref}` });
    seen.add(entry.ref);
  }
});

export function checkCourse(raw: string) {
  let json: unknown;
  try { json = JSON.parse(raw); } catch { return { ok: false as const, problems: ["O arquivo não é um JSON válido."] }; }
  const parsed = coursePackage.safeParse(json);
  if (!parsed.success) return { ok: false as const, problems: parsed.error.issues.map((issue) => issue.code === "custom" ? issue.message : `${issue.path.join(".")}: ${issue.message}`) };
  const lessons = parsed.data.modules.flatMap((module) => module.lessons);
  return {
    ok: true as const, data: parsed.data,
    summary: { title: parsed.data.track.title, modules: parsed.data.modules.length, lessons: lessons.length, exams: lessons.filter(({ kind }) => kind === "exam").length,
      activities: lessons.reduce((sum, step) => sum + step.activities.length, 0) }
  };
}
