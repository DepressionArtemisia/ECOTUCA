import { pageMetadata } from "@/lib/seo";
import { PublicShell } from "@/components/layout/public-shell";
import { RichPageHeader } from "@/components/layout/rich-page-header";
import { RouteBrowser } from "@/features/routes/route-browser";
import { getMediaAsset } from "@/lib/mock-data/media-assets";

export const metadata = pageMetadata("/roteiros", "Roteiros comunitários no Complexo do Alemão | ECOTUCA", "Conheça as propostas de roteiros da Perifa Ecotour para o Complexo do Alemão e a Serra da Misericórdia, em validação com a comunidade.");

const territory = getMediaAsset("panorama-zona-norte-penha");

export default function RoutesPage() {
  return (
    <PublicShell>
      <div className="site-container space-y-6 py-9 sm:py-14">
        <RichPageHeader eyebrow="Perifa Ecotour" title="Roteiros pelo território" description="Conheça propostas de percurso pela Serra da Misericórdia e pelo Complexo do Alemão. A realização das visitas depende de validação local e confirmação da equipe." image={territory.src} imageAlt={territory.alt} />
        <RouteBrowser />
      </div>
    </PublicShell>
  );
}
