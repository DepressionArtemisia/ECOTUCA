import type { ClassStatus, Support } from "@/lib/data/panels";
import type { UserRole, UserStatus } from "@/types/domain";

const zone = "America/Sao_Paulo";
export const dayLabel = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
export const fullDate = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: zone });
export const clock = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: zone });
const moment = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: zone });
const number = new Intl.NumberFormat("pt-BR");

export const count = (value: number, one: string, many: string) => `${number.format(value)} ${value === 1 ? one : many}`;
export const num = (value: number) => number.format(value);

export function ago(value: string | null | undefined, never = "Nunca") {
  if (!value) return never;
  const minutes = Math.max(0, Math.round((Date.now() - Date.parse(value)) / 60000));
  if (minutes < 2) return "agora";
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.round(hours / 24);
  if (days < 30) return `há ${count(days, "dia", "dias")}`;
  return `em ${fullDate.format(new Date(value))}`;
}
export const when = (value: string) => moment.format(new Date(value));

export function duration(seconds: number) {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return `${number.format(Math.floor(minutes / 60))} h${rest ? ` ${rest} min` : ""}`;
}
export const hoursText = (hours: number | null) => hours === null ? "Sem dados" : hours < 1 ? "menos de 1 h" : hours < 48 ? `${number.format(Math.round(hours))} h` : `${number.format(Math.round(hours / 24))} dias`;
export const percent = (part: number | null, total: number | null) => total ? Math.round((part ?? 0) / total * 100) : 0;
export const initials = (name: string) => { const parts = name.trim().split(/\s+/); return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase(); };

export const supportText: Record<NonNullable<Support>, string> = { exam: "Travou na prova", not_started: "Ainda não começou", stopped: "Parou de estudar" };
export const roleText: Record<UserRole, string> = { visitor: "Visitante", tourist: "Visitante", student: "Aluno", teacher: "Professor", guide: "Guia", admin: "Coordenação", super_admin: "Administração" };
export const statusText: Record<UserStatus, string> = { pending: "Pendente", approved: "Com acesso", rejected: "Recusado", suspended: "Suspenso", inactive: "Inativo" };
export const classStatusText: Record<ClassStatus, string> = { planned: "Ainda vai começar", active: "Em andamento", finished: "Encerrada", archived: "Arquivada" };
