import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageBand } from "@/components/layout/page-band";
import { PublicShell } from "@/components/layout/public-shell";
import { publicRoutes, visitCare } from "@/lib/content/public-routes";
import { getMediaAsset } from "@/lib/mock-data/media-assets";

type Params = { params: Promise<{ slug: string }> };
const find = async (params: Params["params"]) => { const { slug } = await params; return publicRoutes.find((route) => route.slug === slug); };

export const dynamicParams = false;
export const generateStaticParams = () => publicRoutes.map(({ slug }) => ({ slug }));
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const route = await find(params);
  return { title: route ? `${route.title} | Perifa Ecotour` : "Roteiro | ECOTUCA", robots: { index: false } };
}

export default async function RouteDetailPage({ params }: Params) {
  const route = await find(params);
  if (!route) notFound();
  const photo = getMediaAsset(route.image);
  return (
    <PublicShell>
      <PageBand tone="orange" title={route.title}>{route.about}</PageBand>
      <figure>
        <Image src={photo.src} alt={photo.alt} width={1600} height={900} sizes="100vw" priority className="h-[clamp(15rem,46vw,36rem)] w-full object-cover" />
        <figcaption className="site-container pt-3 text-sm text-[var(--muted)]"><Link href="/creditos-imagens" className="underline underline-offset-4">Foto: {photo.author}, {photo.license === "Public domain" ? "domínio público" : photo.license}</Link></figcaption>
      </figure>
      <div className="site-container page-body">
        <div className="topic-list">
          <section><h2>O que a proposta reúne</h2><ul className="ruled-list">{route.stops.map((item) => <li key={item}>{item}</li>)}</ul></section>
          <section><h2>Cuidados da visita</h2><ul className="ruled-list">{visitCare.map((item) => <li key={item}>{item}</li>)}</ul></section>
          <section><h2>Quando dá para ir</h2><div>
            <p>O percurso, o ponto de encontro, o valor e o guia só são definidos depois da validação com os moradores. Para conversar sobre uma visita, escreva para a coordenação.</p>
            <p><Link href="/contato" className="text-link">Falar com a coordenação</Link></p>
          </div></section>
        </div>
        <div className="page-actions"><Link href="/roteiros" className="cta-secondary">Ver os outros roteiros</Link></div>
      </div>
    </PublicShell>
  );
}
