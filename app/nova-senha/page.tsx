import type { Metadata } from "next";
import { PublicShell } from "@/components/layout/public-shell";
import { PasswordForm } from "@/features/auth/password-form";

export const metadata: Metadata = { title: "Criar senha | ECOTUCA", robots: { index: false } };

export default function NewPasswordPage() {
  return (
    <PublicShell>
      <div className="site-container py-10 sm:py-16">
        <section className="brand-card mx-auto max-w-xl p-6 sm:p-9">
          <h1 className="text-section-title">Crie sua senha</h1>
          <PasswordForm reset />
        </section>
      </div>
    </PublicShell>
  );
}
