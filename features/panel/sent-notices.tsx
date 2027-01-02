"use client";

import { loadSentNotices } from "@/lib/data/panels";
import { num, when } from "./format";
import { PanelState, useLive } from "./live";

export function SentNotices({ cohort }: { cohort?: string }) {
  const sent = useLive(["notices", cohort ?? "all"], () => loadSentNotices(cohort), 20);
  if (cohort && !sent.data?.length) return null;
  return <section aria-labelledby="enviados"><h2 id="enviados" className={cohort ? "text-card-title" : "text-section-title mb-3"}>Avisos enviados</h2>
    {!sent.data ? <PanelState query={sent} /> : !sent.data.length ? <p className="panel-empty">Nenhum aviso enviado. Depois do envio, aparece aqui quantas pessoas já leram.</p>
      : <ul className="sent-list">{sent.data.slice(0, cohort ? 5 : 30).map((item) => <li key={item.id}><details>
        <summary><span className="min-w-0"><strong>{item.title}</strong><small>{[item.audience, when(item.sent_at), item.author].filter(Boolean).join(", ")}</small></span>
          <span className="sent-read">{item.readers === item.recipients ? "Todos leram" : `Lido por ${num(item.readers)} de ${num(item.recipients)}`}</span></summary>
        <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{item.message}</p></details></li>)}</ul>}
  </section>;
}
