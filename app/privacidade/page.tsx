import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/layout/public-shell";
import { RichPageHeader } from "@/components/layout/rich-page-header";

export const metadata: Metadata = { title: "Privacidade | ECOTUCA" };
const contents = [
  { title: "Entrada com Google", body: "Para entrar com Google, a plataforma recebe do Google seu nome e seu e-mail. Na primeira vez, eles servem para abrir a conta de aluno. Depois, para reconhecer você. Nas páginas de início, cadastro e entrada, carregamos um recurso do Google que pode sugerir a conta aberta no seu navegador." },
  { title: "Ficha do aluno", body: "Para estudar, pedimos como você quer ser chamado, a data de nascimento e o nome que vai no certificado. Telefone, bairro, vínculo com o território, interesses, horários e necessidade de acessibilidade são opcionais e ajudam a organizar a turma. Só você e a coordenação veem a ficha. O professor vê seu nome, suas entregas e seu andamento no curso. Quem quer ensinar preenche a inscrição de professor, lida pela coordenação." },
  { title: "Menores de idade e responsáveis", body: "De 12 a 17 anos, pedimos o nome e o telefone de um responsável, para a coordenação falar com ele quando precisar. Com menos de 12 anos, as aulas só abrem depois que a coordenação confirma a participação com o responsável. A data de nascimento serve para aplicar essa regra. Evite incluir documentos ou informações sensíveis em campos livres." },
  { title: "E-mails e proteção do formulário", body: "Usamos o endereço informado para enviar o link de acesso, responder às inscrições de professor e avisar sobre a conta. Identificadores derivados do endereço de rede e do e-mail ajudam a limitar pedidos repetidos e são removidos depois de um dia." },
  { title: "Sessão, tema e rascunhos", body: "O navegador guarda dados da sessão para manter o acesso e lembra o tema escolhido. Se você salvar um rascunho, as respostas ficam no aparelho. Em dispositivos compartilhados, limpe o rascunho e saia da conta ao terminar." },
  { title: "Estudo e presença", body: "A plataforma registra as etapas concluídas, as respostas das atividades, o tempo de estudo em cada aula e a última visita. O professor da turma e a coordenação usam isso para acompanhar quem precisa de ajuda." },
  { title: "Medição de visitas", body: "O Google Analytics é opcional e carrega nas páginas institucionais em que a medição está disponível, depois que você permite. É possível recusar ou mudar a escolha no rodapé." },
  { title: "Imagem e materiais", body: "A equipe trata autorizações de uso de imagem separadamente. Antes de enviar um material, confira se você tem permissão para compartilhar o conteúdo." },
  { title: "Seus direitos", body: "A LGPD prevê direitos como confirmar o tratamento, acessar e corrigir dados. Conforme o caso, você também pode solicitar a eliminação dos dados ou revogar o consentimento." }
];

export default function PrivacidadePage() {
  return (
    <PublicShell>
      <div className="site-container space-y-5 py-9 sm:py-14">
        <RichPageHeader eyebrow="Informações" title="Privacidade" description="Entenda que informações pedimos, para que servem e quem pode ver." />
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
