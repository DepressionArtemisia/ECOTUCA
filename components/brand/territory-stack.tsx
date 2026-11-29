import Image from "next/image";
import type { CSSProperties } from "react";

type Window = { x: number; y: number; w: number; h: number; door?: boolean };
type House = { color: string; ink: string; x: number; y: number; w: number; h: number; delay: number; windows: Window[] };

// Casas na paleta do manual, empilhadas como no símbolo da ECOTUCA.
// Coordenadas em % do quadro. As janelas são % de cada casa.
const houses: House[] = [
  { color: "#335595", ink: "#FFFFFF", x: 79, y: 24, w: 19, h: 34, delay: .55, windows: [{ x: 22, y: 16, w: 22, h: 14 }, { x: 56, y: 16, w: 22, h: 14 }] },
  { color: "#E9635D", ink: "#3A1A16", x: 0, y: 60, w: 27, h: 36, delay: .7, windows: [{ x: 18, y: 18, w: 24, h: 16 }, { x: 56, y: 18, w: 24, h: 16 }, { x: 38, y: 66, w: 26, h: 34, door: true }] },
  { color: "#2ACCB5", ink: "#3A1A16", x: 24, y: 77, w: 31, h: 23, delay: .8, windows: [{ x: 12, y: 24, w: 16, h: 26 }, { x: 38, y: 24, w: 16, h: 26 }, { x: 64, y: 24, w: 16, h: 26 }] },
  { color: "#FCC224", ink: "#3A1A16", x: 55, y: 58, w: 32, h: 42, delay: .9, windows: [{ x: 14, y: 14, w: 22, h: 16 }, { x: 46, y: 14, w: 22, h: 16 }, { x: 14, y: 44, w: 22, h: 16 }, { x: 62, y: 66, w: 24, h: 34, door: true }] },
  { color: "#3A1A16", ink: "#FE9440", x: 87, y: 62, w: 13, h: 38, delay: 1, windows: [{ x: 30, y: 14, w: 40, h: 12 }, { x: 30, y: 36, w: 40, h: 12 }] },
  { color: "#FE9440", ink: "#3A1A16", x: 42, y: 88, w: 16, h: 12, delay: 1.05, windows: [] }
];

const pct = (value: number) => `${value}%`;

export function TerritoryStack({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="morro" role="img" aria-label={alt}>
      {houses.slice(0, 1).map(renderHouse)}
      <div className="morro-photo">
        <Image src={src} alt="" fill priority sizes="(max-width: 959px) 80vw, 560px" className="object-cover" />
      </div>
      {houses.slice(1).map(renderHouse)}
      <svg className="morro-pin" style={{ "--d": "1.15s" } as CSSProperties} viewBox="0 0 24 32" aria-hidden="true">
        <path d="M12 0C5.4 0 0 5.2 0 11.7 0 20.5 12 32 12 32s12-11.5 12-20.3C24 5.2 18.6 0 12 0z" fill="#E9635D" />
        <circle cx="12" cy="11.5" r="4.6" fill="#FFFFFF" />
      </svg>
    </div>
  );
}

function renderHouse(house: House, index: number) {
  const style = {
    left: pct(house.x), top: pct(house.y), width: pct(house.w), height: pct(house.h),
    background: house.color, "--d": `${house.delay}s`
  } as CSSProperties;
  return (
    <span key={index} className="morro-house" style={style} aria-hidden="true">
      {house.windows.map((window, windowIndex) => (
        <i key={windowIndex} style={{ left: pct(window.x), top: window.door ? undefined : pct(window.y), bottom: window.door ? 0 : undefined, width: pct(window.w), height: pct(window.h), background: house.ink }} />
      ))}
    </span>
  );
}
