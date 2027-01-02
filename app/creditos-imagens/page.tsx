import { pageMetadata } from "@/lib/seo";
import { CreditList } from "@/components/content/credit-list";
import { PublicShell } from "@/components/layout/public-shell";
import { PageBand } from "@/components/layout/page-band";
import { mediaAssets } from "@/lib/mock-data/media-assets";

export const metadata = pageMetadata("/creditos-imagens", "Créditos das imagens | ECOTUCA", "Consulte a autoria, as fontes e as licenças das fotografias utilizadas pela ECOTUCA.");

export default function CreditosImagensPage() {
  return (
    <PublicShell>
      <PageBand tone="blue" title="Créditos das imagens">As fotos do território usam licenças abertas. Obrigado a quem fotografou.</PageBand>
      <div className="site-container page-body"><CreditList assets={mediaAssets} /></div>
    </PublicShell>
  );
}
