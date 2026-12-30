import { rpc } from "@/lib/data/course";

export type Conversation = {
  id: string; subject: string; audience: "teacher" | "admin"; cohort: string | null; lesson: string | null; member: string; member_role: string;
  mine: boolean; last_body: string | null; last_message_at: string; unread: boolean;
};
export type Message = { id: string; author: string; author_role: string | null; mine: boolean; body: string; created_at: string };
export type Contact = { cohort_id: string | null; cohort: string | null; member_id: string | null; name: string; kind: "teacher" | "student" };

export const listConversations = () => rpc<Conversation[]>("list_conversations");
export const readConversation = (id: string) => rpc<Message[]>("read_conversation", { p_conversation: id });
export const sendMessage = (id: string, body: string) => rpc<null>("send_message", { p_conversation: id, p_body: body });
export const listContacts = () => rpc<Contact[]>("message_contacts");
export const startConversation = (input: { audience: "teacher" | "admin"; subject: string; body: string; cohort?: string | null; member?: string | null; lesson?: string | null }) =>
  rpc<string>("start_conversation", { p_audience: input.audience, p_subject: input.subject, p_body: input.body, p_cohort: input.cohort || null, p_member: input.member || null, p_lesson: input.lesson || null });
