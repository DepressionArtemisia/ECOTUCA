import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicShell } from "@/components/layout/public-shell";
import { VerifyCertificate } from "@/features/certificates/verify-certificate";

// Fora dos buscadores: o endereço pode levar ao nome de uma pessoa.
export const metadata: Metadata = {
  title: "Conferir certificado | ECOTUCA",
  description: "Digite o código impresso no certificado para confirmar se ele foi emitido pela ECOTUCA.",
  robots: { index: false, follow: false }
};

export default function CertificateCheckPage() {
  return <PublicShell>
    <div className="site-container max-w-3xl space-y-6 py-9 sm:py-14">
      <header><h1 className="display-2">Conferir certificado</h1><p className="mt-4 text-lg text-[var(--muted)]">Digite o código impresso no certificado para confirmar se ele foi emitido pela ECOTUCA.</p></header>
      <Suspense><VerifyCertificate /></Suspense>
    </div>
  </PublicShell>;
}
