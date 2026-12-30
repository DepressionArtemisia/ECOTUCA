import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { RichPageHeader } from "@/components/layout/rich-page-header";
import { buttonVariants } from "@/components/ui/button";
import { GoogleWelcome } from "@/features/signup/google-welcome";
import { signupAvailability } from "@/lib/data/signup-availability";

export const metadata = pageMetadata("/cadastro", "Como se inscrever na ECOTUCA | Alunos e professores", "Entenda como funciona a inscrição para estudar ou ensinar na escola de ecoturismo do Complexo do Alemão.");
export const dynamic = "force-dynamic";

const roles = [
  { id: "aluno", title: "Quero estudar", description: "Para jovens que querem conhecer o ecoturismo, cuidar do território e aprender a conduzir roteiros locais.", href: "/cadastro/aluno", label: "Inscrição de aluno" },
  { id: "professor", title: "Quero ensinar", description: "Para educadores e facilitadores interessados em preparar aulas e acompanhar a formação dos jovens.", href: "/cadastro/professor", label: "Inscrição de professor" }
];

export default function RegisterPage() {
  const availability = signupAvailability();
  const closed = availability === "closed";
  return (
    <PublicShell>
      <div className="site-container space-y-5 py-9 sm:py-14">
        <RichPageHeader eyebrow="Inscrições" title="Como você quer participar?" description="Conheça as formas de participar da formação da ECOTUCA." />
        <GoogleWelcome open={!closed} />
        <section className="brand-card space-y-2 p-5 sm:p-7" aria-labelledby="situacao-inscricoes">
          <h2 className="text-card-title" id="situacao-inscricoes">{closed ? "Inscrições temporariamente fechadas" : availability === "preview" ? "Inscrições em demonstração" : "Inscrições abertas"}</h2>
          <p className="max-w-[66ch] text-[var(--muted)]">
            {closed ? "Ainda não há formulário aberto para envio. Consulte esta página para acompanhar a próxima abertura."
              : availability === "preview" ? "Você pode conhecer o formulário. Neste ambiente, o preenchimento fica no navegador."
                : "Escolha seu perfil e revise as informações antes do envio. Guarde o protocolo e aguarde a análise da coordenação."}
          </p>
          <Link href="/como-funciona" className="inline-action mt-2">Entender as etapas da formação</Link>
        </section>
        <div className="grid gap-4 md:grid-cols-2">
          {roles.map(({ id, title, description, href, label }, index) => (
            <section id={id} key={href} className="brand-card flex flex-col items-start p-5 sm:p-8">
              <h2 className="text-section-title">{title}</h2>
              <p className="mt-3 max-w-[50ch] flex-1 text-[var(--muted)]">{description}</p>
              {!closed && <Link href={href} className={buttonVariants({ variant: index === 0 ? "primary" : "outline", className: "mt-5" })}>{label}</Link>}
            </section>
          ))}
        </div>
        <p className="text-sm text-[var(--muted)]">Já recebeu as orientações de acesso? <Link href="/entrar" className="inline-action">Entre na plataforma</Link>.</p>
      </div>
    </PublicShell>
  );
}
