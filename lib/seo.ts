import type { Metadata } from "next";

export const canonicalOrigin = "https://ecotuca.com.br";
export const siteTitle = "ECOTUCA | Escola de Ecoturismo do Complexo do Alemão";
export const siteDescription = "Formação em ecoturismo para jovens do Complexo do Alemão, no Rio de Janeiro. Conheça as trilhas de aprendizagem da ECOTUCA e veja como participar.";

export const socialImage = {
  url: "/brand/official/from-manual/png/ecotuca-symbol-yellow-brown-from-manual.png",
  width: 616,
  height: 609,
  type: "image/png",
  alt: "Símbolo oficial da ECOTUCA em amarelo e marrom"
};

export function pageMetadata(path: string, title: string, description: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", locale: "pt_BR", siteName: "ECOTUCA", url: path, title, description, images: [socialImage] },
    twitter: { card: "summary", title, description, images: [socialImage] }
  };
}
