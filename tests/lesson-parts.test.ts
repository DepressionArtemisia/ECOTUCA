import assert from "node:assert/strict";
import { test } from "node:test";
import { lessonParts } from "../lib/lesson-parts";

const text = (count: number) => Array(count).fill("palavra").join(" ");

test("a leitura se divide pelos títulos sem perder nada", () => {
  const content = `> cena ${text(70)}\n\n## Um\n\n${text(80)}\n\n## Dois\n\n${text(80)}\n\n## Para lembrar\n\n- ${text(40)}\n\n## Fontes\n\n- ${text(70)}`;
  const parts = lessonParts(content);
  assert.equal(parts.length, 4);
  assert.match(parts[1], /^## Um/);
  assert.match(parts[3], /## Para lembrar[\s\S]*## Fontes/);
  assert.equal(parts.join("\n\n"), content);
});

test("trecho curto se junta ao vizinho e código não é título", () => {
  assert.equal(lessonParts(`## Um\n\ncurto\n\n## Dois\n\n${text(80)}`).length, 1);
  assert.equal(lessonParts(`${text(80)}\n\n\`\`\`\n## não é título\n\`\`\`\n${text(80)}`).length, 1);
  assert.deepEqual(lessonParts(""), []);
});
