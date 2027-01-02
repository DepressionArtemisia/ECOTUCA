import Link from "next/link";
import { PageBand } from "@/components/layout/page-band";
import { PublicShell } from "@/components/layout/public-shell";
import { sitePages } from "@/lib/navigation/site-map";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("/sitemap", "Mapa do site | ECOTUCA", "Encontre as páginas da escola de ecoturismo do Complexo do Alemão, da formação aos roteiros comunitários.");

export default function SiteMapPage() {
  return (
    <PublicShell>
      <PageBand tone="yellow" title="Mapa do site" />
      <div className="site-container page-body">
        <div className="topic-list">
          {sitePages.map(({ title, items }) => <section key={title}>
            <h2>{title}</h2>
            <ul className="grid gap-5">{items.map(({ label, href, text }) => <li key={href}><Link href={href} className="text-link text-lg">{label}</Link><span className="mt-1 block text-[var(--muted)]">{text}</span></li>)}</ul>
          </section>)}
        </div>
      </div>
    </PublicShell>
  );
}
