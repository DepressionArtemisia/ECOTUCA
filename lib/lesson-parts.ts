const closing = /^## +(fontes|referências|para saber mais)\s*$/i;
const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

/** Divide a leitura da aula pelos títulos. Trecho muito curto se junta ao seguinte, e as fontes ficam com o último. */
export function lessonParts(content: string) {
  const parts: string[] = [];
  let fenced = false;
  let open = "";
  const close = () => { if (open.trim()) parts.push(open.trim()); open = ""; };
  for (const line of content.split("\n")) {
    if (/^\s*```/.test(line)) fenced = !fenced;
    if (!fenced && /^## /.test(line) && !closing.test(line) && words(open) >= 60) close();
    open += `${line}\n`;
  }
  if (parts.length && words(open) < 30) parts[parts.length - 1] += `\n\n${open.trim()}`;
  else close();
  return parts;
}
