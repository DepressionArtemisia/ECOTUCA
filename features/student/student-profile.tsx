"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { EcoButton } from "@/components/brand/eco-button";
import { CourseworkState } from "@/features/coursework/coursework-state";
import { errorText } from "@/lib/data/course";
import { ageOn, readAvatar, saveStudentDetails, type StudentDetails } from "@/lib/data/student-details";
import { FirstSteps } from "./first-steps";
import { HousePicker } from "./house-picker";
import { useStudentDetails } from "./use-student";

const choices = {
  bond: ["Moro no Complexo", "Estudo no Complexo", "Trabalho no Complexo", "Participo de projeto ou coletivo", "Tenho outro vínculo", "Não tenho vínculo direto"],
  education_level: ["Ensino fundamental", "Ensino médio", "EJA", "Ensino técnico", "Ensino superior", "Outro"],
  device: ["Meu celular", "Celular da família", "Computador", "Da escola ou de um projeto"],
  interests: ["Natureza e trilhas", "História e memória", "Cultura e música", "Conduzir visitantes", "Comida e hospitalidade", "Fotografia e comunicação", "Negócio próprio"],
  availability: ["Manhã", "Tarde", "Noite", "Fins de semana"]
};
const phone = { type: "tel", maxLength: 30, placeholder: "(21) 99999-0000" };

/** Ficha do aluno. Só a casa, a idade e o nome são pedidos para começar. O resto é opcional. */
export function StudentProfile({ fallback }: { fallback: ReactNode }) {
  const { query, details, needsFirstSteps } = useStudentDetails();
  if (!query.isSuccess) return <CourseworkState pending={!query.isError} retry={() => void query.refetch()} />;
  if (!details) return fallback;
  if (needsFirstSteps) return <div className="mx-auto max-w-4xl space-y-5"><h1 className="text-display-lg">Meu perfil</h1><FirstSteps details={details} /></div>;
  return <ProfileForm details={details} />;
}

function ProfileForm({ details }: { details: StudentDetails }) {
  const cache = useQueryClient();
  const [form, setForm] = useState(details);
  const [state, setState] = useState<"idle" | "sending" | "saved">("idle");
  const [failure, setFailure] = useState("");
  const age = ageOn(details.birth_date);
  const minor = age !== null && age < 18;
  const change = (values: Partial<StudentDetails>) => { setState("idle"); setForm((current) => ({ ...current, ...values })); };
  const text = (field: keyof StudentDetails) => ({
    value: String(form[field] ?? ""), onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => change({ [field]: event.target.value })
  });
  const input = "field-control mt-1.5 w-full font-normal";

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (state === "sending") return;
    setState("sending");
    setFailure("");
    try {
      const { full_name, preferred_name, avatar, phone: contact, neighborhood, city, bond, education_level, interests, availability, device, accessibility, guardian_name, guardian_phone, guardian_email } = form;
      await saveStudentDetails({ full_name, preferred_name: preferred_name ?? "", avatar, phone: contact ?? "", neighborhood: neighborhood ?? "", city: city ?? "", bond: bond ?? "", education_level: education_level ?? "",
        interests, availability, device: device ?? "", accessibility: accessibility ?? "", ...(minor ? { guardian_name: guardian_name ?? "", guardian_phone: guardian_phone ?? "", guardian_email: guardian_email ?? "" } : {}) });
      await cache.invalidateQueries({ queryKey: ["student-details"] });
      setState("saved");
    } catch (error) {
      setFailure(errorText(error));
      setState("idle");
    }
  }
  const select = (field: "bond" | "education_level" | "device", label: string) => <label className="block font-bold">{label}
    <select className={input} {...text(field)}><option value="">Prefiro não dizer</option>{choices[field].map((option) => <option key={option}>{option}</option>)}</select></label>;
  const many = (field: "interests" | "availability", label: string) => <fieldset className="sm:col-span-2"><legend className="font-bold">{label}</legend>
    <div className="mt-2 flex flex-wrap gap-2">{choices[field].map((option) => {
      const checked = form[field].includes(option);
      return <label key={option} className="answer-chip" data-checked={checked || undefined}><input type="checkbox" className="sr-only" checked={checked}
        onChange={() => change({ [field]: checked ? form[field].filter((item) => item !== option) : [...form[field], option] })} />{option}</label>;
    })}</div></fieldset>;

  return <form method="post" onSubmit={(event) => void submit(event)} className="mx-auto max-w-5xl">
    <h1 className="text-display-lg">Meu perfil</h1>
    <ProfilePart title="Sua casa" note="É ela que marca onde você está na trilha.">
      <div className="sm:col-span-2"><HousePicker {...readAvatar(form.avatar)} onChange={(avatar) => change({ avatar })} /></div>
      <label className="block font-bold">Como quer ser chamado<input className={input} maxLength={60} autoComplete="nickname" {...text("preferred_name")} /></label>
    </ProfilePart>
    <ProfilePart title="Seu certificado" note="Escreva o nome como deve sair no certificado. Depois de emitido, ele não muda mais por aqui.">
      <label className="block font-bold sm:col-span-2">Nome completo<input className={input} required minLength={3} maxLength={160} autoComplete="name" {...text("full_name")} /></label>
      <p><b className="block">Data de nascimento</b>{details.birth_date?.split("-").reverse().join("/")}<span className="mt-1 block text-sm text-[var(--muted)]">Para corrigir, fale com a coordenação.</span></p>
      <p className="[overflow-wrap:anywhere]"><b className="block">E-mail de acesso</b>{details.email}</p>
    </ProfilePart>
    {minor && <ProfilePart title="Seu responsável" note="A coordenação usa este contato quando precisa falar com a sua família.">
      <label className="block font-bold">Nome<input className={input} required minLength={3} maxLength={160} autoComplete="off" {...text("guardian_name")} /></label>
      <label className="block font-bold">Telefone com DDD<input className={input} required autoComplete="off" {...phone} {...text("guardian_phone")} /></label>
      <label className="block font-bold sm:col-span-2">E-mail (opcional)<input type="email" className={input} maxLength={254} autoComplete="off" {...text("guardian_email")} /></label>
    </ProfilePart>}
    <ProfilePart title="Para a turma te conhecer" note="Tudo aqui é opcional. Só você e a coordenação veem.">
      <label className="block font-bold">Seu telefone<input className={input} autoComplete="tel" {...phone} {...text("phone")} /></label>
      <label className="block font-bold">Cidade<input className={input} maxLength={120} autoComplete="address-level2" {...text("city")} /></label>
      <label className="block font-bold">Bairro ou comunidade<input className={input} maxLength={120} {...text("neighborhood")} /></label>
      {select("bond", "Seu vínculo com o Complexo do Alemão")}
      {select("education_level", "Escolaridade")}
      {select("device", "De onde você estuda")}
      {many("interests", "O que mais te interessa")}
      {many("availability", "Quando você costuma estudar")}
      <label className="block font-bold sm:col-span-2">Precisa de algum recurso de acessibilidade?
        <textarea rows={3} maxLength={500} className={input} placeholder="Diga só o recurso, como letras maiores ou intérprete de Libras. Não precisa informar diagnóstico." {...text("accessibility")} /></label>
    </ProfilePart>
    <div className="profile-save" aria-live="polite">
      <EcoButton type="submit" size="lg" disabled={state === "sending"}>{state === "sending" ? "Salvando…" : "Salvar perfil"}</EcoButton>
      {state === "saved" && <p className="font-bold">Perfil salvo.</p>}
      {failure && <p role="alert" className="font-bold">{failure}</p>}
    </div>
  </form>;
}

function ProfilePart({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return <section className="profile-part">
    <div><h2 className="text-card-title">{title}</h2><p className="mt-2 max-w-[32ch] text-[var(--muted)]">{note}</p></div>
    <div className="grid min-w-0 gap-5 sm:grid-cols-2">{children}</div>
  </section>;
}
