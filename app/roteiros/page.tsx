import Image from "next/image";
import Link from "next/link";
import { PageBand } from "@/components/layout/page-band";
import { PublicShell } from "@/components/layout/public-shell";
import { publicRoutes } from "@/lib/content/public-routes";
import { getMediaAsset } from "@/lib/mock-data/media-assets";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("/roteiros", "Roteiros comunitários no Complexo do Alemão | ECOTUCA", "Conheça as propostas de roteiros da Perifa Ecotour para o Complexo do Alemão e a Serra da Misericórdia, em validação com a comunidade.");

export default function RoutesPage() {
  return (
    <PublicShell>
      <PageBand tone="orange" title="Roteiros pelo território">Três propostas da Perifa Ecotour. Elas estão em validação com a comunidade e ainda não têm datas abertas.</PageBand>
      <div className="site-container page-body">
        {publicRoutes.map(({ slug, title, about, image }) => {
          const photo = getMediaAsset(image);
          return <article key={slug} className="route-feature">
            <Image src={photo.src} alt={photo.alt} width={960} height={720} sizes="(max-width: 839px) 92vw, 46vw" />
            <div>
              <h2 className="display-3">{title}</h2>
              <p>{about}</p>
              <p><Link href={`/roteiros/${slug}`} className="text-link">Ver este roteiro</Link></p>
            </div>
          </article>;
        })}
      </div>
    </PublicShell>
  );
}
