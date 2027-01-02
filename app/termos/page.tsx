import type { Metadata } from "next";
import { PublicShell } from "@/components/layout/public-shell";
import { PageBand } from "@/components/layout/page-band";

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
      <PageBand tone="orange" title="Termos de uso">Combinados para participar da formação e usar a plataforma.</PageBand>
      <div className="site-container page-body">
        <ul className="ruled-list max-w-4xl" aria-label="Combinados da plataforma">
          {rules.map((text) => <li key={text}>{text}</li>)}
        </ul>
        <p className="mt-8 text-sm text-[var(--muted)]">Orientações preliminares. A versão completa dos termos está em revisão pela coordenação.</p>
      </div>
    </PublicShell>
  );
}
