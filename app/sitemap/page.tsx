import { pageMetadata } from "@/lib/seo";
import { PublicShell } from "@/components/layout/public-shell";
import { RichPageHeader } from "@/components/layout/rich-page-header";
import { SiteMapExplorer } from "@/components/navigation/site-map-explorer";

export const metadata = pageMetadata("/sitemap", "Mapa do site | ECOTUCA", "Encontre as páginas da escola de ecoturismo do Complexo do Alemão, da formação aos roteiros comunitários.");

export default function SiteMapPage() {
  return (
    <PublicShell>
      <section className="mx-auto max-w-7xl px-5 py-8 sm:px-6 lg:py-12">
        <RichPageHeader
          eyebrow="Mapa do site"
          title="Todos os caminhos da plataforma em um lugar"
          description="Use esta página como guia de navegação para alunos, professores, coordenação, equipe técnica e parceiros."
          badgeTone="mint"
        />
      </section>
      <section className="premium-section pt-2">
        <div className="mx-auto max-w-7xl px-5 sm:px-6">
          <SiteMapExplorer />
        </div>
      </section>
    </PublicShell>
  );
}
