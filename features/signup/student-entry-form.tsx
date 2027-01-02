"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { requestStudentAccess } from "@/app/actions/student-entry";
import { EcoButton } from "@/components/brand/eco-button";
import { GoogleButton } from "@/features/auth/google-button";
import { GoogleEntry } from "@/features/auth/google-entry";
import { readGoogleProfile } from "@/lib/auth/google-profile";

const FullForm = dynamic(() => import("@/features/signup/student-signup-flow").then((module) => module.StudentSignupFlow));

/** Abre a conta de aluno: Google primeiro, e-mail para quem não usa. */
export function StudentEntryForm({ googleEnabled }: { googleEnabled: boolean }) {
  const request = useRef("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "full">("idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const profile = readGoogleProfile();
    if (profile) { setName(profile.name); setEmail(profile.email); }
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (state === "sending") return;
    setState("sending");
    setMessage("");
    request.current ||= crypto.randomUUID();
    try {
      const result = await requestStudentAccess({ id: request.current, name, email });
      if (result.fallback) return setState("full");
      setMessage(result.message);
      setState(result.ok ? "sent" : "idle");
    } catch {
      setMessage("Não foi possível enviar agora. Confira sua conexão e tente de novo.");
      setState("idle");
    }
  }

  if (state === "full") return <FullForm />;
  if (state === "sent") return (
    <div role="status">
      <h2 className="text-section-title">Olhe o seu e-mail</h2>
      <p className="mt-3 max-w-[46ch]">Mandamos um link para <strong className="[overflow-wrap:anywhere]">{email}</strong>. Abra para criar a sua senha e entrar. Pode levar alguns minutos, e às vezes ele cai no spam.</p>
      <p className="mt-3 max-w-[46ch] text-[var(--muted)]">Se este e-mail já tem conta, o link não chega. <Link className="text-link" href="/entrar">Entre</Link> ou <Link className="text-link" href="/recuperar-senha">crie uma nova senha</Link>.</p>
      <button type="button" className="text-link mt-4" onClick={() => { request.current = ""; setState("idle"); }}>Usar outro e-mail</button>
    </div>
  );
  return <>
    {googleEnabled && <>
      <GoogleEntry fallback={<GoogleButton onClick={() => window.location.assign("/entrar")}>Continuar com o Google</GoogleButton>} />
      <p className="form-divider"><span>ou use seu e-mail</span></p>
    </>}
    <form method="post" onSubmit={submit} className="mt-5 space-y-4">
      <label className="block font-bold">Nome completo
        <input className="field-control mt-1.5 w-full" name="name" autoComplete="name" required minLength={3} maxLength={160} value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <label className="block font-bold">E-mail
        <input className="field-control mt-1.5 w-full" name="email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      {message && <p role="alert" className="font-bold">{message}</p>}
      <EcoButton type="submit" size="lg" className="w-full sm:w-auto" disabled={state === "sending"}>{state === "sending" ? "Enviando…" : "Receber meu link de acesso"}</EcoButton>
    </form>
    <p className="mt-5 text-sm text-[var(--muted)]">Ao criar a conta, você segue os <Link className="text-link" href="/termos">termos de uso</Link>. Veja também como cuidamos dos seus <Link className="text-link" href="/privacidade">dados</Link>.</p>
  </>;
}
