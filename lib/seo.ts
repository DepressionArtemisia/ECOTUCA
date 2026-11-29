import type { Metadata } from "next";

export const canonicalOrigin = "https://ecotuca.com.br";
export const siteTitle = "ECOTUCA | Escola de Ecoturismo do Complexo do Alemão";
export const siteDescription = "Formação em ecoturismo para jovens do Complexo do Alemão, no Rio de Janeiro. Conheça as trilhas de aprendizagem da ECOTUCA e veja como participar.";

export const socialImage = {
  url: "/media/territory/complexo-alemao/complexo-alemao-panorama-acediscovery-cc-by-4.jpg",
  alt: "Vista do Complexo do Alemão, no Rio de Janeiro"
};

export function pageMetadata(path: string, title: string, description: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", locale: "pt_BR", siteName: "ECOTUCA", url: path, title, description, images: [socialImage] },
    twitter: { card: "summary_large_image", title, description, images: [socialImage] }
  };
}
