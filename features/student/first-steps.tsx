"use client";

import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Casa } from "@/components/brand/casa";
import { EcoButton } from "@/components/brand/eco-button";
import { errorText } from "@/lib/data/course";
import { ageOn, childAge, readAvatar, saveStudentDetails, termsVersion, type StudentDetails } from "@/lib/data/student-details";
import { HousePicker } from "./house-picker";

const questions = ["Escolha a sua casa no morro", "Quando você nasceu?", "Como vai sair no certificado?"];

/** Três perguntas antes da primeira aula. O resto da ficha é opcional e fica no perfil. */
export function FirstSteps({ details }: { details: StudentDetails }) {
  const cache = useQueryClient();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    preferred_name: details.preferred_name ?? details.full_name.split(" ")[0], avatar: details.avatar ?? "coral-1", birth_date: details.birth_date ?? "",
    guardian_name: details.guardian_name ?? "", guardian_phone: details.guardian_phone ?? "", full_name: details.full_name
  });
  const [accepted, setAccepted] = useState(false);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState("");
  const set = (field: keyof typeof form) => (event: { target: { value: string } }) => setForm((current) => ({ ...current, [field]: event.target.value }));
  const age = ageOn(form.birth_date);
  const minor = age !== null && age < 18;
  const avatar = readAvatar(form.avatar);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending) return;
    setFailure("");
    if (step === 1 && (age === null || age < 5 || age > 110)) return setFailure("Confira a data de nascimento.");
    if (step === 1 && minor && form.guardian_phone.replace(/\D/g, "").length < 10) return setFailure("Informe o telefone do responsável com DDD.");
    if (step < 2) return setStep(step + 1);
    setSending(true);
    try {
      const { guardian_name, guardian_phone, ...own } = form;
      const result = await saveStudentDetails({ ...own, ...(minor ? { guardian_name, guardian_phone } : {}), terms_version: termsVersion });
      if (result === "waiting") return window.location.assign("/app/aguardando-aprovacao");
      await cache.invalidateQueries({ queryKey: ["student-details"] });
      document.getElementById("conteudo")?.scrollIntoView({ block: "start" });
    } catch (error) {
      setFailure(errorText(error));
      setSending(false);
    }
  }

  return <section className="first-steps" aria-labelledby="primeiros-passos">
    <div className="first-steps-houses" role="img" aria-label={`Passo ${step + 1} de 3`}>
      {questions.map((question, index) => <Casa key={question} tone={index === 0 ? avatar.tone : index === 1 ? "yellow" : "mint"} shape={index === 0 ? avatar.shape : index + 1} lit={index < step} dim={index > step} className="w-12" />)}
    </div>
    <form method="post" onSubmit={(event) => void submit(event)} className="mt-4">
      <h2 id="primeiros-passos" className="display-3">{questions[step]}</h2>
      {step === 0 && <>
        <p className="mt-2 max-w-[52ch] text-[var(--muted)]">Ela mostra onde você está na trilha. Dá para mudar depois, no perfil.</p>
        <div className="mt-5"><HousePicker {...avatar} onChange={(value) => setForm((current) => ({ ...current, avatar: value }))} /></div>
        <label className="mt-5 block max-w-sm font-bold">Como quer ser chamado?
          <input className="field-control mt-1.5 w-full" required maxLength={60} autoComplete="nickname" value={form.preferred_name} onChange={set("preferred_name")} /></label>
      </>}
      {step === 1 && <>
        <p className="mt-2 max-w-[52ch] text-[var(--muted)]">A idade serve para cuidar da sua conta. Só você e a coordenação veem.</p>
        <label className="mt-5 block max-w-xs font-bold">Data de nascimento
          <input type="date" className="field-control mt-1.5 w-full" required autoComplete="bday" min="1910-01-01" max={new Date().toISOString().slice(0, 10)} disabled={Boolean(details.birth_date)} value={form.birth_date} onChange={set("birth_date")} /></label>
        {minor && <div className="mt-5 grid max-w-2xl gap-4 sm:grid-cols-2">
          <p className="sm:col-span-2">{age < childAge ? "Como você tem menos de 12 anos, a coordenação liga para a sua família antes de abrir as aulas. Peça ajuda a um adulto para preencher." : "Como você tem menos de 18 anos, precisamos do contato de um adulto responsável. Você já pode começar a estudar."}</p>
          <label className="block font-bold">Nome do responsável<input className="field-control mt-1.5 w-full" required minLength={3} maxLength={160} autoComplete="off" value={form.guardian_name} onChange={set("guardian_name")} /></label>
          <label className="block font-bold">Telefone com DDD<input type="tel" className="field-control mt-1.5 w-full" required maxLength={30} autoComplete="off" placeholder="(21) 99999-0000" value={form.guardian_phone} onChange={set("guardian_phone")} /></label>
        </div>}
      </>}
      {step === 2 && <>
        <p className="mt-2 max-w-[52ch] text-[var(--muted)]">Escreva seu nome completo. Se você usa nome social, pode ser ele.</p>
        <label className="mt-5 block max-w-xl font-bold">Nome no certificado
          <input className="field-control mt-1.5 w-full" required minLength={3} maxLength={160} autoComplete="name" value={form.full_name} onChange={set("full_name")} /></label>
        <p className="first-steps-name" aria-hidden="true">{form.full_name || "Seu nome"}</p>
        <label className="mt-5 flex max-w-2xl items-start gap-3"><input type="checkbox" required className="mt-1 h-5 w-5 shrink-0 accent-[var(--brand-blue)]" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} />
          <span>Li e aceito os <Link className="text-link" href="/termos" target="_blank">termos de uso</Link> e sei como a ECOTUCA usa os meus <Link className="text-link" href="/privacidade" target="_blank">dados</Link>.</span></label>
      </>}
      {failure && <p role="alert" className="mt-4 font-bold">{failure}</p>}
      <div className="mt-6 flex flex-wrap gap-2">
        <EcoButton type="submit" size="lg" disabled={sending}>{step < 2 ? "Continuar" : sending ? "Salvando…" : "Abrir a trilha"}</EcoButton>
        {step > 0 && <EcoButton variant="outline" size="lg" onClick={() => { setFailure(""); setStep(step - 1); }} disabled={sending}>Voltar</EcoButton>}
      </div>
    </form>
  </section>;
}
