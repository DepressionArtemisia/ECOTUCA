import { casaBody, casaFills, casaOpenings, casaTones } from "@/components/brand/casa";

type House = { x: number; y: number; size: number; tone: number; shape: number };

// Empilha as casas em fileiras que estreitam até o alto. Sempre igual para o mesmo total.
function hill(total: number) {
  let base = 3;
  const rows = (width: number) => { const list: number[] = []; for (let n = width; n > 0; n -= 2) list.push(n); return list; };
  while (rows(base).reduce((sum, n) => sum + n, 0) < total) base += 1;
  const houses: House[] = [];
  const levels = rows(base);
  for (let level = 0, left = total; level < levels.length && left > 0; level += 1) {
    const count = Math.min(levels[level], left);
    left -= count;
    for (let index = 0; index < count; index += 1) {
      const seed = (level * 7 + index * 13) % 11;
      houses.push({
        x: (base - count) / 2 * 50 + index * 50 + level * 6 + (seed % 3) * 2, y: (levels.length - 1 - level) * 37 + (seed % 4) * 3,
        size: 52 + (seed % 3) * 3, tone: (index * 2 + level * 3) % 5, shape: seed % 5
      });
    }
  }
  return { houses, width: base * 50 + 50, height: levels.length * 37 + 46 };
}

/** O morro à noite. Cada etapa concluída acende a janela de uma casa, de baixo para cima. */
export function MorroNoite({ total, lit, className, label }: { total: number; lit: number; className?: string; label?: string }) {
  const { houses, width, height } = hill(Math.max(6, Math.min(total, 110)));
  const on = total ? Math.round(lit / total * houses.length) : 0;
  const order = houses.map((house, index) => ({ house, index })).reverse();
  return (
    <svg viewBox={`0 -44 ${width} ${height + 44}`} className={className} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} preserveAspectRatio="xMaxYMax meet">
      <polygon points={`0,${height} ${width * .2},${height * .5} ${width * .46},${-height * .04} ${width * .6},${-height * .02} ${width * .84},${height * .46} ${width},${height}`} fill="#1E3566" />
      {order.map(({ house, index }) => {
        const bright = index < on;
        const [window, door] = casaOpenings[house.shape];
        const tone = casaTones[house.tone];
        return (
          <g key={index} transform={`translate(${house.x} ${house.y}) scale(${house.size / 64})`}>
            <polygon points={casaBody[house.shape]} fill={bright ? casaFills[tone] : index % 2 ? "#2A4580" : "#345192"} />
            <polygon points={door} fill={bright ? "#3A1A16" : "#16264D"} />
            <polygon points={window} fill={bright ? (tone === "yellow" ? "#FFFFFF" : "#FFE38A") : "#16264D"} className={index === on - 1 ? "casa-lit" : undefined} />
          </g>
        );
      })}
    </svg>
  );
}
