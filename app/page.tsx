import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { PublicShell } from "@/components/layout/public-shell";
import { TerritoryStack } from "@/components/brand/territory-stack";
import { getMediaAsset } from "@/lib/mock-data/media-assets";
import { canonicalOrigin, pageMetadata, siteDescription, siteTitle, socialImage } from "@/lib/seo";

export const metadata = pageMetadata("/", siteTitle, siteDescription);

const website = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "ECOTUCA",
  url: canonicalOrigin,
  description: siteDescription,
  inLanguage: "pt-BR",
  publisher: {
    "@type": "Organization",
    "@id": `${canonicalOrigin}/#ecotuca`,
    name: "ECOTUCA",
    alternateName: "Escola de Ecoturismo do Complexo do Alemão",
    url: canonicalOrigin,
    logo: new URL(socialImage.url, canonicalOrigin).href,
    areaServed: {
      "@type": "Place",
      name: "Complexo do Alemão",
      containedInPlace: { "@type": "City", name: "Rio de Janeiro" }
    }
  }
};

const panorama = getMediaAsset("complexo-alemao-panorama");
const laje = getMediaAsset("complexo-alemao-public-domain");

const trails = [
  {
    tone: "trail-blue",
    title: "Formação de guia local",
    text: "Planejar um percurso, conduzir um grupo com segurança e contar a história do território com a própria voz.",
    topics: ["Hospitalidade", "Segurança", "Narrativa"]
  },
  {
    tone: "trail-mint",
    title: "Meio ambiente e biodiversidade",
    text: "Ecologia urbana, a Serra da Misericórdia, água e resíduos, e os cuidados de quem leva gente para a trilha.",
    topics: ["Serra", "Água", "Resíduos"]
  },
  {
    tone: "trail-orange",
    title: "Agenda 2030 e empreendedorismo",
    text: "Turismo responsável, renda que fica no bairro e como mostrar o resultado do seu trabalho para quem apoia.",
    topics: ["ODS", "Renda local", "Impacto"]
  }
];

const places = [
  ["Serra da Misericórdia", "natureza e memória"],
  ["Mirantes do Alemão", "leitura da paisagem"],
  ["Igreja da Penha", "história e cidade"],
  ["Estações do teleférico", "memória da mobilidade"]
];

const steps = [
  { step: "#E9635D", stepText: "#B8433E", title: "Crie sua conta", text: "Entre com o Google ou com o e-mail. O painel abre na hora e você completa seus dados lá dentro." },
  { step: "#FCC224", stepText: "#9A6B00", title: "Entre na sua turma", text: "Cada turma tem até 30 pessoas e um professor para tirar dúvidas." },
  { step: "#335595", stepText: "#335595", title: "Estude e pratique", text: "Aulas curtas na plataforma, atividades para decidir e praticar, e devolutiva de quem ensina." },
  { step: "#2ACCB5", stepText: "#0F7A6B", title: "Conclua a trilha", text: "Com todas as etapas concluídas, o certificado sai com o seu nome e um código para conferir." }
];

const routes = [
  { slug: "serra-da-misericordia", title: "Serra da Misericórdia", text: "Natureza, memória e mirantes, com guia formado na ECOTUCA.", image: getMediaAsset("panorama-zona-norte-penha") },
  { slug: "mirantes-e-memorias-do-complexo", title: "Mirantes da Penha e do Alemão", text: "Paisagem, fotografia e a relação entre os dois morros.", image: getMediaAsset("igreja-da-penha") },
  { slug: "caminho-verde-do-alemao", title: "Caminhos do Alemão", text: "O território contado por quem vive nele: cultura, memória e cotidiano.", image: getMediaAsset("visao-do-complexo") }
];

export default function HomePage() {
  return (
    <PublicShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(website).replace(/</g, "\\u003c") }} />
      <section className="site-container hero" aria-labelledby="titulo">
        <div className="hero-copy">
          <p className="hero-kicker" style={{ "--d": ".05s" } as CSSProperties}>Escola de Ecoturismo do Complexo do Alemão</p>
          <h1 id="titulo" className="home-title" style={{ "--d": ".12s" } as CSSProperties}>O território<br />ensina.</h1>
          <p className="hero-lead" style={{ "--d": ".2s" } as CSSProperties}>
            A ECOTUCA forma jovens do Alemão para receber quem chega: ler a paisagem, cuidar do grupo e contar a história do lugar com a própria voz. As aulas ficam na plataforma. A prática acontece nas ruas, mirantes e trilhas do bairro.
          </p>
          <div className="mt-9 flex flex-wrap gap-3" style={{ "--d": ".28s" } as CSSProperties}>
            <Link href="/cadastro" className="cta-primary">Quero estudar</Link>
            <Link href="#trilhas" className="cta-secondary">Ver as trilhas</Link>
          </div>
          <dl className="hero-facts" style={{ "--d": ".36s" } as CSSProperties}>
            <div><dt>Para quem</dt><dd>Jovens do Complexo do Alemão e arredores</dd></div>
            <div><dt>Como entrar</dt><dd>Conta aberta na hora, com Google ou e-mail</dd></div>
            <div><dt>Ao concluir</dt><dd>Certificado com o seu nome</dd></div>
          </dl>
        </div>
        <figure>
          <TerritoryStack src={panorama.src} alt="Casas coloridas empilhadas em volta de uma vista do Complexo do Alemão" />
          <figcaption className="hero-caption">
            <span>Complexo do Alemão, Zona Norte do Rio</span>
            <Link href="/creditos-imagens" className="underline underline-offset-4">Foto: {panorama.author}, {panorama.license}</Link>
          </figcaption>
        </figure>
      </section>

      <section id="trilhas" className="site-container pb-[clamp(4rem,8vw,7.5rem)]" aria-labelledby="trilhas-titulo">
        <div className="split-head">
          <h2 id="trilhas-titulo" className="display-2">Três trilhas, o mesmo chão.</h2>
          <p>Cada trilha junta aulas curtas na plataforma, atividades no território e devolutiva dos professores. Você avança no seu ritmo e a turma caminha junto.</p>
        </div>
        <div>
          {trails.map((trail) => (
            <Link key={trail.title} href="/como-funciona" className={`trail-band ${trail.tone}`}>
              <h3>{trail.title}</h3>
              <p>{trail.text}</p>
              <ul aria-label="Temas">{trail.topics.map((topic) => <li key={topic}>{topic}</li>)}</ul>
            </Link>
          ))}
        </div>
      </section>

      <section className="territory" aria-labelledby="territorio-titulo">
        <div className="territory-grid">
          <Image src={laje.src} alt="Vista de uma laje no Alemão, com casas descendo o morro até as montanhas" width={1600} height={1452} sizes="(max-width: 959px) 100vw, 58vw" />
          <div className="territory-copy">
            <h2 id="territorio-titulo" className="display-2 text-brand-yellow">A sala de aula tem vista.</h2>
            <p className="mt-6 max-w-[30em] text-lg leading-relaxed">Parte da formação acontece fora da tela. A turma sobe, observa, anota e volta com perguntas. O bairro é conteúdo, e quem mora nele é referência.</p>
            <ul className="place-list">
              {places.map(([name, theme]) => <li key={name}><span className="font-bold">{name}</span><span>{theme}</span></li>)}
            </ul>
          </div>
        </div>
      </section>

      <section className="site-container section-pad" aria-labelledby="jornada-titulo">
        <h2 id="jornada-titulo" className="display-2 max-w-[11em]">Da porta de entrada ao certificado.</h2>
        <ol className="steps">
          {steps.map((item, index) => (
            <li key={item.title} style={{ "--step": item.step, "--step-text": item.stepText } as CSSProperties}>
              <b aria-hidden="true">{index + 1}</b>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="perifa-band" aria-labelledby="perifa-titulo">
        <div className="site-container section-pad perifa-grid">
          <div>
            <h2 id="perifa-titulo" className="sr-only">Perifa Ecotour</h2>
            <Image src="/brand/official/from-manual/png/perifa-ecotour-horizontal-from-manual.png" alt="Perifa Ecotour" width={1298} height={758} className="h-auto w-[min(20rem,80%)]" />
            <p className="mt-8 max-w-[26em] text-lg leading-relaxed">A ECOTUCA é a escola da Perifa Ecotour. Quem se forma aqui guia visitantes pelo Alemão, com o olhar de quem vive no território.</p>
            <Link href="/roteiros" className="cta-secondary mt-8">Conhecer os roteiros</Link>
          </div>
          <ul>
            {routes.map((route) => (
              <li key={route.slug}>
                <Link href={`/roteiros/${route.slug}`} className="route-row">
                  <Image src={route.image.src} alt="" width={272} height={200} sizes="136px" />
                  <div>
                    <h3>{route.title}</h3>
                    <p>{route.text}</p>
                    <span className="status-chip">Em validação com a comunidade</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="site-container section-pad invite-grid" aria-label="Outras formas de participar">
        <div style={{ "--line": "#335595" } as CSSProperties}>
          <h2 className="display-3">Você ensina?</h2>
          <p>Educadores, guias e pesquisadores podem colaborar com aulas, materiais e saídas de campo.</p>
          <Link href="/cadastro#professor" className="text-link text-lg">Quero ensinar na ECOTUCA</Link>
        </div>
        <div style={{ "--line": "#E9635D" } as CSSProperties}>
          <h2 className="display-3">Quer ser parceiro?</h2>
          <p>Escolas, universidades e organizações podem propor turmas, visitas educativas e apoio à formação.</p>
          <Link href="/contato" className="text-link text-lg">Falar com a coordenação</Link>
        </div>
      </section>
    </PublicShell>
  );
}
