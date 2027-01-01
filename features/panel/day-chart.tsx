"use client";

import { useState } from "react";
import { dayLabel, num } from "./format";

// Uma medida por vez, um eixo só. A tabela repete os números para leitor de tela e para quem prefere ler.
export function DayChart({ days, unit, label }: { days: { day: string; value: number }[]; unit: [string, string]; label: string }) {
  const [active, setActive] = useState<number | null>(null);
  const peak = Math.max(...days.map(({ value }) => value), 0);
  const step = niceStep(peak);
  const top = Math.max(step, Math.ceil(peak / step) * step);
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, index) => index * step);
  const say = (value: number) => `${num(value)} ${value === 1 ? unit[0] : unit[1]}`;
  const every = Math.ceil(days.length / 7);
  const shown = active === null ? null : days[active];
  return <figure className="day-chart" aria-label={label}>
    <div className="day-chart-plot" aria-hidden="true" onPointerLeave={() => setActive(null)}>
      {ticks.map((tick) => <span key={tick} className="day-chart-line" style={{ bottom: `${tick / top * 100}%` }}><b>{num(tick)}</b></span>)}
      <div className="day-chart-bars">{days.map(({ day, value }, index) => <span key={day} className="day-chart-slot" data-active={active === index || undefined}
        onPointerEnter={() => setActive(index)} onPointerDown={() => setActive(index)}><i style={{ height: `${value / top * 100}%` }} /></span>)}</div>
      {shown && active !== null && <p className="day-chart-tip" style={{ left: `clamp(4.5rem, ${(active + .5) / days.length * 100}%, calc(100% - 4.5rem))` }}>
        <b>{say(shown.value)}</b><span>{dayLabel.format(new Date(shown.day))}</span></p>}
    </div>
    <div className="day-chart-axis" aria-hidden="true">{days.map(({ day }, index) => <span key={day}>{(days.length - 1 - index) % every === 0 ? dayLabel.format(new Date(day)) : ""}</span>)}</div>
    {peak === 0 && <p className="text-sm text-[var(--muted)]">Nenhum registro neste período.</p>}
    <details className="mt-2"><summary className="inline-action cursor-pointer text-sm">Ver em tabela</summary>
      <div className="panel-scroll max-h-64"><table className="panel-table"><thead><tr><th scope="col">Dia</th><th scope="col">{label}</th></tr></thead>
        <tbody>{[...days].reverse().map(({ day, value }) => <tr key={day}><th scope="row">{dayLabel.format(new Date(day))}</th><td>{num(value)}</td></tr>)}</tbody></table></div>
    </details>
  </figure>;
}

function niceStep(peak: number) {
  if (peak <= 4) return 1;
  const raw = peak / 4;
  const scale = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map((factor) => factor * scale).find((value) => value >= raw) ?? raw;
}
