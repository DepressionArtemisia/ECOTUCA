import { pageMetadata } from "@/lib/seo";
import { PublicShell } from "@/components/layout/public-shell";
import { PageBand } from "@/components/layout/page-band";
import { FaqAccordion } from "@/components/content/faq-accordion";

export const metadata = pageMetadata("/faq", "Perguntas frequentes sobre a formação | ECOTUCA", "Tire dúvidas sobre inscrição, acesso, aulas e certificado na escola de ecoturismo do Complexo do Alemão.");

const items = [
  { question: "Como entro no curso?", answer: "Na página de cadastro, continue com o Google ou peça um link pelo e-mail. A conta de aluno abre na hora e você completa seus dados dentro do painel." },
  { question: "Quem pode estudar?", answer: "Quem se interessa por ecoturismo, educação ambiental e cultura do Complexo do Alemão. De 12 a 17 anos, a pessoa informa o contato de um responsável. Com menos de 12, a coordenação fala com a família antes de liberar as aulas." },
  { question: "O link não chegou no meu e-mail. E agora?", answer: "Espere alguns minutos e confira o spam. Se o endereço já tem conta, use Esqueci minha senha na tela de entrada. Se continuar sem chegar, fale com a coordenação." },
  { question: "O que vou estudar?", answer: "A história e a cultura do Complexo do Alemão, turismo de base comunitária, a serra e seus bichos, segurança, primeiros cuidados, liderança, acolhimento, roteiro e renda. O índice completo está em Como funciona." },
  { question: "Preciso de computador?", answer: "Não. As aulas, as atividades e o certificado funcionam no navegador do celular. Você pode começar em um aparelho e continuar em outro." },
  { question: "Como recebo o certificado?", answer: "Ao concluir todas as etapas obrigatórias, você emite o certificado no próprio painel, com o nome que escreveu no cadastro e um código para conferir." },
  { question: "Como posso colaborar como professor?", answer: "Use a inscrição de professor para apresentar sua experiência, os assuntos que pode ensinar e sua disponibilidade. A coordenação conversa com você para planejar a participação." },
  { question: "Como faço para visitar o território?", answer: "Os roteiros do site são propostas em validação com a comunidade. Ainda não há datas abertas. Para falar de uma visita, escreva para a coordenação." },
  { question: "Como recupero minha senha?", answer: "Na tela de entrada, escolha Esqueci minha senha. Você recebe um link por e-mail para criar uma senha nova." }
];

export default function FaqPage() {
  return (
    <PublicShell>
      <PageBand tone="coral" title="Perguntas frequentes">Como entrar, estudar, emitir o certificado e visitar o território.</PageBand>
      <div className="site-container page-body"><FaqAccordion items={items} /></div>
    </PublicShell>
  );
}
