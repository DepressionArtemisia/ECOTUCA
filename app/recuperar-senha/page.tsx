import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { PasswordForm } from "@/features/auth/password-form";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

export const metadata: Metadata = { title: "Recuperar senha | ECOTUCA", robots: { index: false } };
export const dynamic = "force-dynamic";

export default function RecoverPasswordPage() {
  const available = !shouldEnforceAppAccess() || process.env.ECOTUCA_PASSWORD_EMAIL_ENABLED === "true";
  return (
    <PublicShell>
      <div className="site-container py-10 sm:py-16">
        <section className="brand-card mx-auto max-w-xl p-6 sm:p-9">
          <h1 className="text-section-title">Recuperar senha</h1>
          {available ? (
            <>
              <p className="mt-3 text-[var(--muted)]">Informe o e-mail da sua conta para solicitar um link temporário.</p>
              <PasswordForm />
            </>
          ) : (
            <>
              <p className="mt-3 text-[var(--muted)]">A recuperação por e-mail está temporariamente indisponível.</p>
              <div className="mt-4 flex flex-wrap gap-4">
                <Link href="/contato" className="inline-action">Consultar contato</Link>
                <Link href="/entrar" className="inline-action">Voltar para entrar</Link>
              </div>
            </>
          )}
        </section>
      </div>
    </PublicShell>
  );
}
