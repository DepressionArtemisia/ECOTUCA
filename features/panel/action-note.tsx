import type { ActionNote as Note } from "./use-action";

export function ActionNote({ note }: { note: Note | null }) {
  return note && <p role={note.failed ? "alert" : "status"} className="panel-note" data-failed={note.failed || undefined}>{note.text}</p>;
}
