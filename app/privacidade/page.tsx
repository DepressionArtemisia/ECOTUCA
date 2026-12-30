import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { RichPageHeader } from "@/components/layout/rich-page-header";

export const metadata: Metadata = { title: "Privacidade | ECOTUCA" };
const contents = [
  { title: "Entrada com Google", body: "Para entrar com Google, use a conta com o mesmo e-mail do seu cadastro. A plataforma usa a identificação da conta para reconhecer seu perfil. Nas páginas de início, inscrição e entrada, carregamos um recurso do Google que pode sugerir a conta aberta no seu navegador. Se você continuar sem ter cadastro, seu nome e e-mail ficam só nesta aba para preencher a inscrição. A coordenação continua responsável pela aprovação do acesso." },
  { title: "Inscrição e acompanhamento", body: "Quando as inscrições estão abertas, a coordenação usa as respostas do formulário para avaliar a candidatura e organizar a turma. O formulário pede identificação, contato, vínculo com o território e disponibilidade, de acordo com o perfil." },
  { title: "Menores de idade e responsáveis", body: "A turma aceita estudantes a partir de 16 anos. Para quem tem 16 ou 17 anos, o formulário pede dados de contato de um responsável e a coordenação confirma a participação com ele antes de liberar o acesso. Evite incluir documentos ou informações sensíveis em campos livres." },
  { title: "E-mails e proteção do formulário", body: "Usamos o endereço informado para entregar o protocolo, comunicar a decisão e orientar o acesso. A equipe consulta as respostas no painel de acesso restrito. Um identificador derivado do endereço de rede ajuda a limitar envios repetidos e é removido após um dia." },
  { title: "Sessão, tema e rascunhos", body: "O navegador guarda dados da sessão para manter o acesso e lembra o tema escolhido. Se você salvar um rascunho, as respostas ficam no aparelho. Em dispositivos compartilhados, limpe o rascunho e saia da conta ao terminar." },
  { title: "Medição de visitas", body: "O Google Analytics é opcional e carrega nas páginas institucionais em que a medição está disponível, depois que você permite. É possível recusar ou mudar a escolha no rodapé." },
  { title: "Imagem e materiais", body: "A equipe trata autorizações de uso de imagem separadamente. Antes de enviar um material, confira se você tem permissão para compartilhar o conteúdo." },
  { title: "Seus direitos", body: "A LGPD prevê direitos como confirmar o tratamento, acessar e corrigir dados. Conforme o caso, você também pode solicitar a eliminação dos dados ou revogar o consentimento." }
];

export default function PrivacidadePage() {
  return (
    <PublicShell>
      <div className="site-container space-y-5 py-9 sm:py-14">
        <RichPageHeader eyebrow="Informações" title="Privacidade" description="Entenda para que servem as informações pedidas na inscrição e como o rascunho fica salvo." />
        <div className="grid gap-4 md:grid-cols-2">
          {contents.map(({ title, body }) => (
            <section key={title} className="brand-card p-5">
              <h2 className="text-card-title">{title}</h2><p className="mt-2 text-[var(--muted)]">{body}</p>
            </section>
          ))}
        </div>
        <div className="flex flex-wrap gap-4">
          <a href="#preferencias-analytics" className="inline-action text-sm">Preferências de privacidade</a>
          <Link href="/contato" className="inline-action text-sm">Falar com a coordenação sobre privacidade</Link>
        </div>
        <p className="text-sm text-[var(--muted)]">Aviso preliminar. A versão completa da política está em revisão.</p>
      </div>
    </PublicShell>
  );
}
