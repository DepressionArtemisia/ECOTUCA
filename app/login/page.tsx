import type { Metadata } from "next";
import Link from "next/link";
import { MorroNoite } from "@/components/brand/morro-noite";
import { PublicShell } from "@/components/layout/public-shell";
import { buttonVariants } from "@/components/ui/button";
import { LoginForm } from "@/features/auth/login-form";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Entrar | ECOTUCA",
  description: "Acesse sua conta na plataforma de ensino ECOTUCA.",
  robots: { index: false, follow: false }
};

export default function LoginPage() {
  return (
    <PublicShell>
      <div className="site-container entry-layout">
        <LoginForm googleEnabled={shouldEnforceAppAccess() && process.env.ECOTUCA_GOOGLE_LOGIN_ENABLED === "true"} />
        <div className="grid content-start gap-5">
          <div className="night-panel entry-scene">
            <h2 className="display-3">Primeira vez por aqui?</h2>
            <p className="mt-3 max-w-[40ch] text-lg">O aluno entra na hora, com o Google ou com o e-mail. Seus dados você completa lá dentro.</p>
            <Link href="/cadastro" className={buttonVariants({ className: "mt-5" })}>Criar conta de aluno</Link>
            <MorroNoite total={42} lit={17} className="mt-6 w-full" />
          </div>
          <p className="entry-teacher">Quer ensinar? <Link href="/cadastro/professor" className="text-link">Faça a inscrição de professor</Link>.</p>
        </div>
      </div>
    </PublicShell>
  );
}
