import type { Metadata } from "next";
import { PublicShell } from "@/components/layout/public-shell";
import { RichPageHeader } from "@/components/layout/rich-page-header";

export const metadata: Metadata = { title: "Termos de uso | ECOTUCA" };
const rules = [
  "Use seus dados verdadeiros. Quem tem menos de 18 anos informa o contato de um responsável. Quem tem menos de 12 espera a coordenação falar com a família.",
  "A conta de aluno abre na hora. A de professor depende da análise da coordenação.",
  "Mantenha sua senha em segurança e saia da conta ao terminar de usar um aparelho compartilhado.",
  "Respeite alunos, professores e moradores. Compartilhe fotos, vídeos e materiais somente quando houver autorização.",
  "Siga as orientações da turma para entregas, avaliações e certificação. Consulte os critérios comunicados pela coordenação.",
  "Os roteiros no site apresentam propostas de percurso. A realização de uma visita depende de validação local e confirmação da equipe."
];

export default function TermosPage() {
  return (
    <PublicShell>
      <div className="site-container space-y-5 py-9 sm:py-14">
        <RichPageHeader eyebrow="Informações" title="Termos de uso" description="Combinados para participar da formação e usar a plataforma." />
        <section className="brand-card max-w-4xl p-5 sm:p-7" aria-label="Combinados da plataforma">
          <ol className="list-decimal space-y-3 ps-6 leading-relaxed">
            {rules.map((text) => <li key={text}>{text}</li>)}
          </ol>
        </section>
        <p className="text-sm text-[var(--muted)]">Orientações preliminares. A versão completa dos termos está em revisão pela coordenação.</p>
      </div>
    </PublicShell>
  );
}
