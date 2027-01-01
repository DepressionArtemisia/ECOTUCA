import Image from "next/image";
import Link from "next/link";
import { BookOpen, CircleHelp, Compass, House, MapPin, MessageCircle, Route } from "lucide-react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { BrandStripe } from "@/components/brand/brand-stripe";
import { ThemeToggle } from "@/components/brand/theme-toggle";
import { NavigationMenu, MenuIcon } from "@/components/layout/navigation-menu";
import { GoogleOneTap } from "@/features/auth/google-one-tap";
import { AnalyticsPreferences } from "@/components/layout/analytics-preferences";

const navigation = [
  { label: "A escola", href: "/sobre" },
  { label: "Como funciona", href: "/como-funciona" },
  { label: "Roteiros", href: "/roteiros" },
  { label: "Dúvidas", href: "/faq" }
];

const menuGroups = [
  {
    label: "Formação",
    items: [
      { label: "Início", href: "/", icon: <MenuIcon tone="yellow"><House size={18} strokeWidth={2.1} /></MenuIcon> },
      { label: "A escola", href: "/sobre", icon: <MenuIcon tone="blue"><BookOpen size={18} strokeWidth={2.1} /></MenuIcon> },
      { label: "Como funciona", href: "/como-funciona", icon: <MenuIcon tone="mint"><Route size={18} strokeWidth={2.1} /></MenuIcon> }
    ]
  },
  {
    label: "Território",
    items: [
      { label: "Roteiros Perifa Ecotour", href: "/roteiros", icon: <MenuIcon tone="orange"><Compass size={18} strokeWidth={2.1} /></MenuIcon> },
      { label: "Créditos das imagens", href: "/creditos-imagens", icon: <MenuIcon tone="brown"><MapPin size={18} strokeWidth={2.1} /></MenuIcon> }
    ]
  },
  {
    label: "Ajuda",
    items: [
      { label: "Dúvidas", href: "/faq", icon: <MenuIcon tone="coral"><CircleHelp size={18} strokeWidth={2.1} /></MenuIcon> },
      { label: "Contato", href: "/contato", icon: <MenuIcon tone="blue"><MessageCircle size={18} strokeWidth={2.1} /></MenuIcon> }
    ]
  }
];

const footerSections = [
  { title: "Formação", links: [
    { label: "Como funciona", href: "/como-funciona" },
    { label: "Criar conta", href: "/cadastro" },
    { label: "Quero ensinar", href: "/cadastro#professor" },
    { label: "Entrar", href: "/entrar" }
  ] },
  { title: "Projeto", links: [
    { label: "A escola", href: "/sobre" },
    { label: "Roteiros", href: "/roteiros" },
    { label: "Contato", href: "/contato" },
    { label: "Dúvidas", href: "/faq" }
  ] },
  { title: "Informações", links: [
    { label: "Privacidade", href: "/privacidade" },
    { label: "Termos de uso", href: "/termos" },
    { label: "Créditos das imagens", href: "/creditos-imagens" },
    { label: "Mapa do site", href: "/sitemap" }
  ] }
];

export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="public-shell">
      <GoogleOneTap />
      <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
      <header className="site-header">
        <BrandStripe />
        <div className="site-container site-header-row">
          <BrandLogo className="brand-logo-lg" />
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Navegação principal">
            {navigation.map((item) => (
              <Link key={item.href} href={item.href} className="site-nav-link">{item.label}</Link>
            ))}
          </nav>
          <div className="flex min-w-0 items-center gap-2">
            <div className="hidden lg:block"><ThemeToggle /></div>
            <span className="hidden lg:block"><Link href="/entrar" className="site-nav-link">Entrar</Link></span>
            <Link href="/cadastro" className="cta-primary cta-compact">Quero estudar</Link>
            <NavigationMenu
              groups={menuGroups}
              label="Menu do site"
              title="Menu"
              footer={
                <div className="grid gap-3">
                  <div className="grid grid-cols-2 gap-2">
                    <Link href="/entrar" className="cta-secondary cta-compact">Entrar</Link>
                    <Link href="/cadastro" className="cta-primary cta-compact">Quero estudar</Link>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-1">
                    <span className="text-sm font-bold">Tema</span>
                    <ThemeToggle />
                  </div>
                </div>
              }
            />
          </div>
        </div>
      </header>
      <main id="conteudo" tabIndex={-1}>{children}</main>
      <footer className="site-footer">
        <BrandStripe />
        <div className="site-container grid gap-10 pt-14 lg:grid-cols-[1fr_1.45fr]">
          <div>
            <Image src="/brand/official/from-manual/png/ecotuca-symbol-yellow-brown-from-manual.png" alt="ECOTUCA" width={616} height={609} className="h-20 w-20 rounded" />
            <p className="mt-5 max-w-xs leading-relaxed text-[#e8d9d4]">Escola de Ecoturismo do Complexo do Alemão, uma iniciativa da Perifa Ecotour.</p>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3">
            {footerSections.map((section) => (
              <div key={section.title}>
                <h2 className="font-bold text-brand-yellow">{section.title}</h2>
                <ul className="mt-2">
                  {section.links.map((item) => (
                    <li key={item.href}><Link className="footer-link" href={item.href}>{item.label}</Link></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <p className="site-container mt-10 border-t border-white/15 pt-6 text-sm text-[#cdb9b3]">Fotos do território sob licenças abertas, com autoria em <Link href="/creditos-imagens" className="underline underline-offset-4">Créditos das imagens</Link>.</p>
        <AnalyticsPreferences />
      </footer>
    </div>
  );
}
