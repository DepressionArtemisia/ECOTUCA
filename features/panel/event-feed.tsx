import Link from "next/link";
import type { PanelEvent } from "@/lib/data/panels";
import { ago, when } from "./format";

export function EventFeed({ events, personHref }: { events: PanelEvent[]; personHref?: (id: string) => string }) {
  if (!events.length) return <p className="panel-empty">Nenhum registro até agora.</p>;
  return <ol className="event-feed">{events.map((event, index) => <li key={`${event.at}:${event.kind}:${index}`} data-kind={event.kind}>
    <time dateTime={event.at} title={when(event.at)}>{ago(event.at)}</time>
    <p>{event.person && personHref ? <Link href={personHref(event.person)}>{event.text}</Link> : event.text}{event.actor && <small>Por {event.actor}</small>}</p>
  </li>)}</ol>;
}
