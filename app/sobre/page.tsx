import Image from "next/image";
import Link from "next/link";
import { PageBand } from "@/components/layout/page-band";
import { PublicShell } from "@/components/layout/public-shell";
import { getMediaAsset } from "@/lib/mock-data/media-assets";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("/sobre", "Sobre a ECOTUCA | Escola de Ecoturismo", "Conheça a escola de ecoturismo do Complexo do Alemão e a iniciativa Perifa Ecotour.");

const territory = getMediaAsset("visao-do-complexo");

export default function AboutPage() {
  return (
    <PublicShell>
      <PageBand tone="yellow" title="A escola nasce no território">A ECOTUCA é a escola da Perifa Ecotour no Complexo do Alemão. Ela prepara jovens para contar a história do lugar onde vivem e trabalhar como guias locais.</PageBand>
      <Image src={territory.src} alt={territory.alt} width={1600} height={900} sizes="100vw" className="h-[clamp(15rem,46vw,36rem)] w-full object-cover" />
      <div className="site-container page-body">
        <div className="topic-list">
          <section><h2>Formação e trabalho</h2><p>O curso ensina a planejar um roteiro, conduzir um grupo com segurança e encontrar trabalho e renda no turismo comunitário.</p></section>
          <section><h2>Cuidado com o ambiente</h2><p>A serra, a água, a mata e os resíduos entram nas aulas pelas situações que os alunos encontram no dia a dia.</p></section>
          <section><h2>Memória contada por quem vive</h2><p>Os moradores compartilham referências e histórias. Os roteiros são pensados com respeito à imagem das pessoas e dependem da validação do território.</p></section>
          <section>
            <h2>Quem faz</h2>
            <div>
              <p>O Projeto ECOTUCA tem apoio do Programa Pista, da FAPERJ. A coordenação é da professora Maria Geralda de Miranda, da Universidade Santa Úrsula (USU). No território, a coordenação é de Mariluce Mariá, da ONG Favelart.</p>
              <p>A equipe reúne também Marcus Alexandre Cavalcanti Barros e Marcos Antonio Diniz, da USU, e Gercton Coitinho, da UERJ.</p>
            </div>
          </section>
        </div>
        <div className="page-actions">
          <Link className="cta-primary" href="/como-funciona">Conhecer a formação</Link>
          <Link className="cta-secondary" href="/roteiros">Ver os roteiros</Link>
        </div>
      </div>
    </PublicShell>
  );
}
