import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { RichPageHeader } from "@/components/layout/rich-page-header";
import { buttonVariants } from "@/components/ui/button";

export const metadata = pageMetadata("/como-funciona", "Como funciona a formação | ECOTUCA", "Entenda a entrada, a turma, as trilhas e a jornada de formação em ecoturismo da ECOTUCA.");

const steps = [
  { title: "Crie sua conta", description: "O aluno entra com o Google ou pede um link por e-mail. O painel abre na hora. Quem quer ensinar preenche a inscrição de professor e espera a resposta da coordenação." },
  { title: "Complete seus dados e entre na turma", description: "Você conta como quer ser chamado, sua idade e o nome que vai no certificado. De 12 a 17 anos, informa também o contato de um responsável. Cada turma tem até 30 pessoas e um professor." },
  { title: "Siga a trilha etapa por etapa", description: "Cada etapa junta leitura, atividades e revisão. Concluiu uma, a próxima abre. Ficou com dúvida, pergunte ao professor pela própria aula." },
  { title: "Conclua as etapas do curso", description: "Passe nas provas, entregue o projeto e emita o certificado com o seu nome. Qualquer pessoa pode conferir se ele é verdadeiro pelo código." }
];

export default function ComoFuncionaPage() {
  return (
    <PublicShell>
      <div className="site-container space-y-5 py-9 sm:py-14">
        <RichPageHeader eyebrow="A formação" title="Da entrada ao certificado" description="A formação aproxima o aprendizado digital das práticas de turismo comunitário e educação ambiental no Complexo do Alemão." />
        <ol className="grid gap-4 md:grid-cols-2">
          {steps.map(({ title, description }, index) => (
            <li key={title} className="brand-card p-5 sm:p-7">
              <span className="workspace-icon font-bold" aria-hidden="true">{index + 1}</span>
              <h2 className="text-card-title mt-3">{title}</h2>
              <p className="mt-2 max-w-[62ch] text-[var(--muted)]">{description}</p>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-2">
          <Link className={buttonVariants()} href="/cadastro">Criar minha conta</Link>
          <Link className={buttonVariants({ variant: "outline" })} href="/faq">Ver perguntas frequentes</Link>
        </div>
      </div>
    </PublicShell>
  );
}
