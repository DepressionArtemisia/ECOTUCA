import { z } from "zod";

type FieldKind = "text" | "email" | "tel" | "date" | "textarea" | "select" | "radio" | "checkboxGroup" | "consent";

export type SignupField = {
  name: string;
  label: string;
  kind?: FieldKind;
  placeholder?: string;
  options?: string[];
  required?: boolean;
  requiredWhen?: { field: string; value: string | boolean };
  showWhen?: { field: string; value: string | boolean };
  helperText?: string;
  fullWidth?: boolean;
};

export type SignupSection = { title: string; description: string; fields: SignupField[] };
export type SignupValue = string | boolean | string[];
export type SignupData = Record<string, SignupValue>;
export type SignupRole = "student" | "teacher" | "guide" | "tourist";

const email = z.string().email().max(254);
const saoPauloDate = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" });

export function signupAge(birthDate: SignupValue | undefined) {
  if (typeof birthDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const dateParts = Object.fromEntries(saoPauloDate.formatToParts().map(({ type, value }) => [type, Number(value)]));
  const [birthYear, birthMonth, birthDay] = birthDate.split("-").map(Number);
  const { year, month, day } = dateParts;
  return year - birthYear - (month < birthMonth || (month === birthMonth && day < birthDay) ? 1 : 0);
}

export function studentEligibilityIssue(data: SignupData) {
  const age = signupAge(data.dataNascimento);
  if (age === null) return null;
  if (age < 16) return "A turma aceita estudantes a partir de 16 anos.";
  if (data.menorIdade && data.menorIdade !== (age < 18 ? "Sim" : "Não")) {
    return "A resposta sobre ser menor de idade deve corresponder à data de nascimento.";
  }
  return null;
}

export function isVisible(field: SignupField, data: SignupData) {
  return !field.showWhen || data[field.showWhen.field] === field.showWhen.value;
}

export function isRequired(field: SignupField, data: SignupData) {
  return field.required === true || Boolean(field.requiredWhen && data[field.requiredWhen.field] === field.requiredWhen.value);
}

export function validateField(field: SignupField, value: SignupValue | undefined, required: boolean) {
  if (value === undefined) return !required;
  if (field.kind === "consent") return typeof value === "boolean" && (!required || value);
  if (field.kind === "checkboxGroup") return Array.isArray(value) && (!required || value.length > 0) && value.every((option) => field.options?.includes(option));
  if (typeof value !== "string") return false;
  const text = value.trim();
  if (!text) return !required;
  if (field.kind === "email") return email.safeParse(text).success;
  if (field.kind === "tel") {
    const digits = text.replace(/\D/g, "");
    return /^[+\d().\s-]+$/.test(text) && digits.length >= 8 && digits.length <= 15;
  }
  if (field.kind === "date") {
    const parsed = new Date(text);
    return /^\d{4}-\d{2}-\d{2}$/.test(text) && Number.isFinite(parsed.getTime())
      && parsed.toISOString().slice(0, 10) === text && parsed.getTime() <= Date.now();
  }
  if (field.kind === "radio" || field.kind === "select") return field.options?.includes(text) ?? false;
  return true;
}

export function getInvalidFields(fields: SignupField[], data: SignupData) {
  return fields.filter((field) => isVisible(field, data) && !validateField(field, data[field.name], isRequired(field, data)));
}
