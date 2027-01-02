import Link from "next/link";
import { PageBand } from "@/components/layout/page-band";
import { PublicShell } from "@/components/layout/public-shell";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("/contato", "Contato com a coordenação | ECOTUCA", "Conheça o canal de contato da ECOTUCA para dúvidas sobre a formação, propostas de parceria e roteiros comunitários.");
export const dynamic = "force-dynamic";

const topics = [
  { title: "Conta e aulas", text: "Já estuda aqui? Escreva pela área Dúvidas, dentro do painel, e a mensagem chega direto ao seu professor ou à coordenação.", href: "/app/mensagens?nova=1", action: "Abrir minhas mensagens" },
  { title: "Inscrição", text: "As respostas sobre idade, acesso e certificado estão nas perguntas frequentes.", href: "/faq", action: "Ver perguntas frequentes" },
  { title: "Parcerias e imprensa", text: "Escreva para o e-mail acima e conte quem você é, o que propõe e para quando.", href: "/sobre", action: "Conhecer o projeto" }
];

export default function ContatoPage() {
  const email = process.env.ECOTUCA_CONTACT_EMAIL?.trim();
  const contact = email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;

  return (
    <PublicShell>
      <PageBand tone="mint" title="Fale com a ECOTUCA">Sobre a formação, parcerias, imprensa ou visitas, quem responde é a coordenação.</PageBand>
      <div className="site-container page-body">
        {contact ? <a href={`mailto:${contact}`} className="text-link display-3 inline-block [overflow-wrap:anywhere]">{contact}</a>
          : <p className="text-lg">O canal direto de atendimento ainda está sendo definido.</p>}
        <div className="topic-list mt-12">
          {topics.map(({ title, text, href, action }) => <section key={title}>
            <h2>{title}</h2><div><p>{text}</p><p><Link href={href} className="text-link">{action}</Link></p></div>
          </section>)}
        </div>
      </div>
    </PublicShell>
  );
}
