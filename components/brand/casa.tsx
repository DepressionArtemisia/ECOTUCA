export type CasaTone = "coral" | "yellow" | "blue" | "orange" | "mint";

export const casaFills: Record<CasaTone, string> = { coral: "#E9635D", yellow: "#FCC224", blue: "#335595", orange: "#FE9440", mint: "#2ACCB5" };
export const casaTones: CasaTone[] = ["coral", "yellow", "blue", "orange", "mint"];

// Silhuetas do símbolo da marca: telhado de uma água, duas águas, laje e caixa-d'água.
export const casaBody = [
  "4,22 58,6 61,61 2,60",
  "3,27 30,5 61,24 58,61 5,62",
  "6,12 60,15 58,61 3,60",
  "5,18 24,17 24,5 41,4 42,16 60,15 59,60 3,62",
  "2,9 59,24 61,60 5,61"
];
// Cada casa tem uma janela e uma porta, tortas como no recorte do manual.
export const casaOpenings = [
  ["13,31 29,28 30,43 14,44", "39,36 51,35 52,61 39,61"],
  ["36,30 51,31 50,45 36,44", "14,35 27,34 27,61 13,61"],
  ["12,25 29,25 28,40 12,39", "39,34 51,34 50,61 38,61"],
  ["36,27 52,26 51,41 37,41", "13,34 26,35 26,61 13,61"],
  ["33,32 50,34 50,47 34,46", "12,31 24,33 24,61 13,61"]
];

/** Casa da marca. Com `lit`, a janela acende: é assim que o aluno vê uma etapa concluída. */
export function Casa({ tone = "coral", shape = 0, lit = false, dim = false, className }: {
  tone?: CasaTone; shape?: number; lit?: boolean; dim?: boolean; className?: string;
}) {
  const index = ((shape % casaBody.length) + casaBody.length) % casaBody.length;
  const [window, door] = casaOpenings[index];
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <polygon points={casaBody[index]} fill={dim ? "var(--casa-off, #cbbdb8)" : casaFills[tone]} />
      <polygon points={door} fill={dim ? "var(--casa-off-ink, #a08a84)" : "#3A1A16"} />
      <polygon points={window} className={lit ? "casa-window casa-lit" : "casa-window"} fill={lit ? (tone === "yellow" ? "#FFFFFF" : "#FFE38A") : dim ? "var(--casa-off-ink, #a08a84)" : "#3A1A16"} />
    </svg>
  );
}
