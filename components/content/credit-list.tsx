import Image from "next/image";
import type { MediaAsset } from "@/types/media";

export function CreditList({ assets }: { assets: MediaAsset[] }) {
  return <ul className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
    {assets.map((asset) => <li key={asset.id}>
      <Image src={asset.src} alt={asset.alt} width={720} height={480} sizes="(max-width: 639px) 92vw, (max-width: 1023px) 46vw, 30vw" className="aspect-[3/2] w-full object-cover" />
      <h2 className="mt-4 text-xl font-bold leading-tight">{asset.title}</h2>
      <p className="mt-1">Foto de {asset.author}</p>
      <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1"><a className="text-link" href={asset.licenseUrl}>{asset.license === "Public domain" ? "Domínio público" : asset.license}</a><a className="text-link" href={asset.source}>Ver a original</a></p>
    </li>)}
  </ul>;
}
