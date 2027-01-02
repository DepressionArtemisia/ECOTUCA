/** Páginas públicas, na ordem em que aparecem no mapa do site. `hidden` fica fora do sitemap.xml. */
export const sitePages: { title: string; items: { label: string; href: string; text: string; hidden?: boolean }[] }[] = [
  { title: "A escola", items: [
    { label: "Início", href: "/", text: "O curso, o território e como entrar." },
    { label: "A escola", href: "/sobre", text: "O projeto e quem faz." },
    { label: "Como funciona", href: "/como-funciona", text: "Da conta ao certificado, e o índice do curso." },
    { label: "Dúvidas", href: "/faq", text: "Respostas rápidas." },
    { label: "Contato", href: "/contato", text: "Como falar com a coordenação." }
  ] },
  { title: "Estudar", items: [
    { label: "Criar conta", href: "/cadastro", text: "Conta de aluno na hora ou inscrição de professor." },
    { label: "Entrar", href: "/entrar", text: "Para quem já tem conta.", hidden: true },
    { label: "Conferir certificado", href: "/certificado", text: "Confirme um certificado pelo código.", hidden: true }
  ] },
  { title: "Território", items: [
    { label: "Roteiros", href: "/roteiros", text: "As propostas da Perifa Ecotour." }
  ] },
  { title: "Informações", items: [
    { label: "Privacidade", href: "/privacidade", text: "O que pedimos e quem pode ver." },
    { label: "Termos de uso", href: "/termos", text: "Os combinados da plataforma." },
    { label: "Créditos das imagens", href: "/creditos-imagens", text: "Autoria e licenças das fotos." }
  ] }
];
