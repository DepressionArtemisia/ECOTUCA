"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, PenLine, Send } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { EmptyHouse } from "@/components/brand/empty-house";
import { EcoButton } from "@/components/brand/eco-button";
import { buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/features/auth/auth-provider";
import { useDraft } from "@/features/course/use-draft";
import { CourseworkState } from "@/features/coursework/coursework-state";
import { errorText, isUuid } from "@/lib/data/course";
import { listContacts, listConversations, readConversation, sendMessage, startConversation, type Conversation } from "@/lib/data/messages";
import { cn } from "@/lib/utils";

const when = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
const roleNames: Record<string, string> = { student: "Aluno", teacher: "Professor", admin: "Coordenação", super_admin: "Coordenação" };

export function MessageCenter() {
  const { user } = useAuth();
  const params = useSearchParams();
  const selected = params.get("conversa");
  const composing = params.has("nova");
  const list = useQuery({ queryKey: ["conversations", user?.id], enabled: Boolean(user?.id), refetchInterval: 30000, queryFn: listConversations });
  const current = list.data?.find(({ id }) => id === selected);
  const other = (item: Conversation) => item.mine ? (item.audience === "admin" ? "Coordenação" : "Professores") : item.member;
  return <section className="mx-auto max-w-6xl">
    <header className="workspace-intro"><h1 className="text-display-lg">{user?.role === "student" ? "Dúvidas" : "Mensagens"}</h1>
      {!composing && <Link href="/app/mensagens?nova=1" className={buttonVariants()}><PenLine size={17} aria-hidden="true" /> Nova conversa</Link>}
    </header>
    <div className="message-layout mt-5">
      <div className={cn("min-w-0", (selected || composing) && "message-behind")}>
        {!list.isSuccess ? <CourseworkState pending={!list.isError} retry={() => void list.refetch()} />
          : list.data.length ? <ul className="brand-card divide-y divide-[var(--border-soft)] overflow-hidden">{list.data.map((item) => <li key={item.id}>
            <Link href={`/app/mensagens?conversa=${item.id}`} className="message-link" aria-current={item.id === selected ? "true" : undefined}>
              <span className="flex items-baseline justify-between gap-2"><span className="truncate font-bold">{other(item)}</span><span className="shrink-0 text-xs text-[var(--muted)]">{when.format(new Date(item.last_message_at))}</span></span>
              <span className="mt-0.5 flex items-center gap-2"><span className="truncate text-sm font-bold">{item.subject}</span>{item.unread && item.id !== selected && <Badge tone="mint">Nova</Badge>}</span>
              <span className="mt-0.5 block truncate text-sm text-[var(--muted)]">{item.last_body}</span>
            </Link></li>)}</ul>
            : <EmptyHouse title="Nenhuma conversa ainda">{user?.role === "student" ? "Tire dúvidas das aulas com o professor ou fale com a coordenação sobre matrícula, acesso e certificado." : "As conversas com alunos, professores e coordenação aparecem aqui."}</EmptyHouse>}
      </div>
      {composing ? <NewConversation /> : selected && isUuid(selected) ? <Thread key={selected} id={selected} conversation={current} title={current ? other(current) : ""} />
        : <p className="message-empty">Escolha uma conversa para ler.</p>}
    </div>
  </section>;
}

function BackLink() {
  return <Link href="/app/mensagens" className="inline-action text-sm lg:hidden"><ArrowLeft size={16} aria-hidden="true" /> Todas as conversas</Link>;
}

function Thread({ id, conversation, title }: { id: string; conversation?: Conversation; title: string }) {
  const { user } = useAuth();
  const cache = useQueryClient();
  const [body, setBody, clearBody] = useDraft(`ecotuca:message:${user?.id}:${id}`, "");
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState("");
  const end = useRef<HTMLLIElement>(null);
  const messages = useQuery({ queryKey: ["conversation", id, user?.id], refetchInterval: 12000, queryFn: () => readConversation(id) });
  const count = messages.data?.length ?? 0;
  useEffect(() => {
    if (!count) return;
    end.current?.scrollIntoView({ block: "nearest" });
    void cache.invalidateQueries({ queryKey: ["unread-notices"] });
    void cache.invalidateQueries({ queryKey: ["conversations"] });
  }, [count, cache]);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (sending || !body.trim()) return;
    setSending(true);
    setFailure("");
    try {
      await sendMessage(id, body);
      setBody("");
      clearBody();
      await messages.refetch();
    } catch (error) {
      setFailure(errorText(error, "A mensagem não foi enviada. O texto continua aqui. Tente de novo."));
    } finally {
      setSending(false);
    }
  }
  return <section className="min-w-0 space-y-3" aria-label="Conversa">
    <BackLink />
    {conversation && <header className="brand-card p-4"><h2 className="text-lg font-bold [overflow-wrap:anywhere]">{conversation.subject}</h2>
      <p className="text-sm text-[var(--muted)]">{[title, conversation.cohort, conversation.lesson && `Etapa: ${conversation.lesson}`].filter(Boolean).join(" · ")}</p></header>}
    {!messages.isSuccess ? <CourseworkState pending={!messages.isError} retry={() => void messages.refetch()} /> : <>
      <ol className="message-thread" aria-live="polite">{messages.data.map((message, index) => <li key={message.id} ref={index === count - 1 ? end : undefined} className="message-bubble" data-mine={message.mine || undefined}>
        <p className="text-xs font-bold">{message.mine ? "Você" : `${message.author}${message.author_role ? `, ${roleNames[message.author_role] ?? ""}` : ""}`} <span className="font-normal">{when.format(new Date(message.created_at))}</span></p>
        <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{message.body}</p></li>)}</ol>
      <form method="post" onSubmit={(event) => void send(event)} className="brand-card space-y-2 p-4">
        <label className="block text-sm font-bold">Responder<textarea rows={3} maxLength={5000} required value={body} onChange={(event) => setBody(event.target.value)} className="field-control mt-2 w-full font-normal" /></label>
        <EcoButton type="submit" disabled={sending || !body.trim()}><Send size={16} aria-hidden="true" /> {sending ? "Enviando…" : "Enviar"}</EcoButton>
        {failure && <p role="alert" className="font-bold">{failure}</p>}
      </form>
    </>}
  </section>;
}

function NewConversation() {
  const { user } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const lesson = params.get("aula");
  const [state, setState] = useState<"idle" | "sending">("idle");
  const [failure, setFailure] = useState("");
  const contacts = useQuery({ queryKey: ["message-contacts", user?.id], enabled: Boolean(user?.id), queryFn: listContacts });
  const admin = user?.role === "admin" || user?.role === "super_admin";
  const options = (contacts.data ?? []).map((contact, index) => ({ value: String(index), member: contact.member_id, label: user?.role === "student" ? `${contact.name} (professor, ${contact.cohort})` : contact.cohort ? `${contact.name} (${contact.cohort})` : `${contact.name} (${roleNames[contact.kind]})` }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "sending") return;
    const fields = new FormData(event.currentTarget);
    const to = String(fields.get("to"));
    const contact = to === "admin" ? null : contacts.data?.[Number(to)];
    setState("sending");
    setFailure("");
    try {
      const id = await startConversation({
        audience: to === "admin" || admin ? "admin" : "teacher", subject: String(fields.get("subject")), body: String(fields.get("body")),
        cohort: contact?.cohort_id, member: contact?.member_id, lesson: lesson && isUuid(lesson) ? lesson : null
      });
      router.replace(`/app/mensagens?conversa=${id}`);
    } catch (error) {
      setFailure(errorText(error, "A mensagem não foi enviada. O texto continua aqui. Tente de novo."));
      setState("idle");
    }
  }
  if (!contacts.isSuccess) return <CourseworkState pending={!contacts.isError} retry={() => void contacts.refetch()} />;
  return <section className="min-w-0 space-y-3"><BackLink />
    <form method="post" onSubmit={(event) => void submit(event)} className="brand-card space-y-4 p-5 sm:p-6">
      <h2 className="text-card-title">Nova conversa</h2>
      {admin && !options.length ? <p>Aprove um aluno ou professor para começar uma conversa.</p> : <>
        <label className="block text-sm font-bold">Para<select name="to" required defaultValue={options.find(({ member }) => member && member === params.get("para"))?.value} className="field-control mt-2 w-full">
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          {!admin && <option value="admin">Coordenação</option>}
        </select></label>
        <label className="block text-sm font-bold">Assunto<input name="subject" required minLength={3} maxLength={160} defaultValue={params.get("assunto")?.slice(0, 160) ?? ""} className="field-control mt-2 w-full" /></label>
        <label className="block text-sm font-bold">Mensagem<textarea name="body" required rows={6} maxLength={5000} className="field-control mt-2 w-full font-normal" /></label>
        {!admin && <p className="text-sm text-[var(--muted)]">A coordenação pode ler as conversas da plataforma para cuidar da segurança de todos.</p>}
        <EcoButton type="submit" disabled={state === "sending"}><Send size={16} aria-hidden="true" /> {state === "sending" ? "Enviando…" : "Enviar"}</EcoButton>
      </>}
      {failure && <p role="alert" className="font-bold">{failure}</p>}
    </form>
  </section>;
}
