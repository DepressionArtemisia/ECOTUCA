"use client";

import { useEffect, useState } from "react";
import { readGoogleProfile, type GoogleProfile } from "@/lib/auth/google-profile";

export function GoogleWelcome({ open }: { open: boolean }) {
  const [profile, setProfile] = useState<GoogleProfile | null>(null);
  useEffect(() => setProfile(readGoogleProfile()), []);
  if (!profile) return null;
  return (
    <section className="brand-card p-5 [overflow-wrap:anywhere] sm:p-7" role="status">
      <h2 className="text-card-title">{profile.name ? `Oi, ${profile.name.split(" ")[0]}!` : "Oi!"} Falta a sua inscrição</h2>
      <p className="mt-2 max-w-[66ch] text-[var(--muted)]">
        A conta {profile.email} ainda não tem acesso. {open ? "Escolha abaixo como quer participar. Seu nome e e-mail já vão preenchidos." : "Você poderá se inscrever quando as inscrições abrirem."} Se já se inscreveu, aguarde a aprovação da coordenação.
      </p>
    </section>
  );
}
