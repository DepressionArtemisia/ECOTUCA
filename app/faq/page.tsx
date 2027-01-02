import { pageMetadata } from "@/lib/seo";
import { PublicShell } from "@/components/layout/public-shell";
import { RichPageHeader } from "@/components/layout/rich-page-header";
import { FaqAccordion } from "@/components/content/faq-accordion";

export const metadata = pageMetadata("/faq", "Perguntas frequentes sobre a formação | ECOTUCA", "Tire dúvidas sobre inscrição, acesso, aulas e certificado na escola de ecoturismo do Complexo do Alemão.");

const items = [
  { question: "Como entro no curso?", answer: "Na página de cadastro, continue com o Google ou peça um link pelo e-mail. A conta de aluno abre na hora e você completa seus dados dentro do painel." },
  { question: "Quem pode estudar?", answer: "Quem se interessa por ecoturismo, educação ambiental e cultura do Complexo do Alemão. De 12 a 17 anos, a pessoa informa o contato de um responsável. Com menos de 12, a coordenação fala com a família antes de liberar as aulas." },
  { question: "O link não chegou no meu e-mail. E agora?", answer: "Espere alguns minutos e confira o spam. Se o endereço já tem conta, use Esqueci minha senha na tela de entrada. Se continuar sem chegar, fale com a coordenação." },
  { question: "O que vou estudar?", answer: "As trilhas abordam condução de grupos, segurança nos percursos, biodiversidade urbana, turismo comunitário e Agenda 2030." },
  { question: "Como posso colaborar como professor?", answer: "Use a inscrição de professor para apresentar sua experiência, os assuntos que pode ensinar e sua disponibilidade. A coordenação conversa com você para planejar a participação." },
  { question: "Como faço para visitar o território?", answer: "Consulte a página de roteiros para ver as propostas e os cuidados de cada percurso. A realização depende da avaliação local, da disponibilidade da equipe e das condições da visita." },
  { question: "Como recupero minha senha?", answer: "Na tela de entrada, escolha Esqueci minha senha. A página informa se a recuperação por e-mail está disponível e quais são os próximos passos." }
];

export default function FaqPage() {
  return (
    <PublicShell>
      <div className="site-container space-y-5 py-9 sm:py-14">
        <RichPageHeader eyebrow="Ajuda" title="Perguntas frequentes" description="Saiba como entrar, participar da formação e conhecer os roteiros." />
        <FaqAccordion items={items} />
      </div>
    </PublicShell>
  );
}
