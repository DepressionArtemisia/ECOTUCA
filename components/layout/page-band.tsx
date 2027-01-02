import type { CSSProperties, ReactNode } from "react";
import { Casa, casaFills, casaTones, type CasaTone } from "@/components/brand/casa";
import { toneInk } from "@/lib/course-path";

/** Abertura das páginas públicas: uma faixa na cor da marca, com casas apoiadas na borda de baixo. */
export function PageBand({ tone, title, children }: { tone: CasaTone; title: string; children?: ReactNode }) {
  const tones = casaTones.filter((item) => item !== tone);
  return <header className="page-band" style={{ "--tone": casaFills[tone], "--tone-ink": toneInk[tone] } as CSSProperties}>
    <div className="site-container page-band-grid">
      <div>
        <h1 className="display-2">{title}</h1>
        {children && <p>{children}</p>}
      </div>
      <div className="page-band-houses" aria-hidden="true">
        {[1, 3, 0, 4, 2].map((shape, index) => <Casa key={shape} tone={tones[index % tones.length]} shape={shape} lit={index % 2 === 0} />)}
      </div>
    </div>
  </header>;
}
