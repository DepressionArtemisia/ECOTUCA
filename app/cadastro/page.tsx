import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { MorroNoite } from "@/components/brand/morro-noite";
import { PublicShell } from "@/components/layout/public-shell";
import { buttonVariants } from "@/components/ui/button";
import { StudentEntryForm } from "@/features/signup/student-entry-form";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";
import { signupAvailability } from "@/lib/data/signup-availability";

export const metadata = pageMetadata("/cadastro", "Crie sua conta na ECOTUCA | Alunos e professores", "Abra sua conta de aluno e comece o curso de ecoturismo do Complexo do Alemão. Quem quer ensinar se inscreve com a coordenação.");
export const dynamic = "force-dynamic";

export default function RegisterPage() {
  const availability = signupAvailability();
  return (
    <PublicShell>
      <div className="site-container entry-layout">
        <section id="aluno" className="entry-panel" aria-labelledby="criar-conta">
          <h1 id="criar-conta" className="text-display-lg">{availability === "closed" ? "As entradas estão fechadas agora" : "Crie sua conta e comece"}</h1>
          {availability === "closed" ? <>
            <p className="mt-4 max-w-[46ch] text-lg text-[var(--muted)]">Volte a esta página para saber da próxima abertura. Quem já tem conta continua entrando normalmente.</p>
            <Link href="/entrar" className={buttonVariants({ className: "mt-6" })}>Entrar na plataforma</Link>
          </> : <>
            <p className="mb-6 mt-4 max-w-[46ch] text-lg text-[var(--muted)]">O curso é aberto a quem quer conhecer o ecoturismo e o Complexo do Alemão. Você entra na hora e completa seus dados lá dentro.</p>
            {availability === "open" ? <StudentEntryForm googleEnabled={shouldEnforceAppAccess() && process.env.ECOTUCA_GOOGLE_LOGIN_ENABLED === "true"} />
              : <Link href="/cadastro/aluno" className={buttonVariants({ size: "lg" })}>Ver o cadastro em demonstração</Link>}
          </>}
          <p className="mt-6">Já tem conta? <Link href="/entrar" className="text-link">Entre aqui</Link>.</p>
        </section>
        <div className="grid content-start gap-5">
          <div className="night-panel entry-scene">
            <p className="display-3">Cada etapa que você conclui acende uma casa.</p>
            <MorroNoite total={42} lit={17} className="mt-6 w-full" />
          </div>
          <section id="professor" className="entry-teacher">
            <h2 className="text-section-title">Quer ensinar?</h2>
            <p className="mt-2 max-w-[48ch]">Professores e facilitadores se inscrevem por um formulário, e a coordenação responde por e-mail.</p>
            {availability !== "closed" && <Link href="/cadastro/professor" className="text-link mt-3 inline-block">Fazer a inscrição de professor</Link>}
          </section>
        </div>
      </div>
    </PublicShell>
  );
}
