import type { CSSProperties } from "react";
import Link from "next/link";
import { Casa, casaTones } from "@/components/brand/casa";
import { PageBand } from "@/components/layout/page-band";
import { PublicShell } from "@/components/layout/public-shell";
import { courseOutline } from "@/lib/content/course-outline";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("/como-funciona", "Como funciona a formação | ECOTUCA", "Entenda a entrada, a turma, a trilha e o certificado da formação em ecoturismo da ECOTUCA.");

const steps = [
  { title: "Crie sua conta", text: "Entre com o Google ou peça um link por e-mail. O painel abre na hora. Quem quer ensinar preenche a inscrição de professor e espera a resposta da coordenação." },
  { title: "Diga quem você é", text: "Você escolhe a sua casa no morro, conta sua idade e escreve o nome que vai no certificado. De 12 a 17 anos, informa também o contato de um responsável." },
  { title: "Entre na turma", text: "Cada turma tem até 30 pessoas e um professor. Ficou com dúvida, pergunte a ele de dentro da própria aula." },
  { title: "Suba etapa por etapa", text: "Cada etapa junta leitura curta e atividades. Concluiu uma, a casa acende e a próxima abre." },
  { title: "Chegue ao alto do morro", text: "Passe nas provas, entregue o seu projeto e emita o certificado com o seu nome. Qualquer pessoa confere pelo código se ele é verdadeiro." }
];

export default function ComoFuncionaPage() {
  return (
    <PublicShell>
      <PageBand tone="blue" title="Da entrada ao certificado">Você estuda no celular ou no computador, no seu ritmo, com uma turma e um professor por perto.</PageBand>
      <div className="site-container page-body">
        <ol className="way">
          {steps.map(({ title, text }, index) => <li key={title}>
            <Casa tone={casaTones[index]} shape={[1, 0, 2, 4, 3][index]} lit />
            <div><h2>{title}</h2><p>{text}</p></div>
          </li>)}
        </ol>
      </div>
      <section className="course-band" aria-labelledby="indice">
        <div className="site-container section-pad">
          <h2 id="indice" className="display-2">O que você vai estudar</h2>
          <ol className="course-index mt-10" style={{ "--rows": Math.ceil(courseOutline.length / 2) } as CSSProperties}>
            {courseOutline.map(({ title, text }, index) => <li key={title}>
              <Casa tone={casaTones[index % 5]} shape={index * 2 % 5} lit />
              <div><h3>{title}</h3><p>{text}</p></div>
            </li>)}
          </ol>
          <div className="page-actions">
            <Link className="cta-primary" href="/cadastro">Criar minha conta</Link>
            <Link className="cta-secondary" href="/faq">Tirar dúvidas</Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
