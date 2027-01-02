import Link from "next/link";
import { Bell, Home, MapPinned, MessageCircle, UserRound } from "lucide-react";

const tabs = [
  { label: "Início", href: "/app/aluno", icon: Home },
  { label: "Trilha", href: "/app/aluno/trilhas", icon: MapPinned },
  { label: "Dúvidas", href: "/app/mensagens", icon: MessageCircle },
  { label: "Avisos", href: "/app/notificacoes", icon: Bell },
  { label: "Perfil", href: "/app/perfil", icon: UserRound }
];

/** Atalhos do aluno no celular. Dentro da aula eles saem, para a leitura ocupar a tela. */
export function StudentTabs({ activeHref, unread }: { activeHref?: string; unread: number }) {
  return <nav className="student-tabs" aria-label="Atalhos">
    {tabs.map(({ label, href, icon: Icon }) => <Link key={href} href={href} className="student-tab" aria-current={activeHref === href ? "page" : undefined}>
      <Icon size={22} aria-hidden="true" />{label}
      {label === "Avisos" && unread > 0 && <span className="unread-dot !right-[calc(50%-1.5rem)] !top-0">{unread > 9 ? "9+" : unread}<span className="sr-only"> não lidos</span></span>}
    </Link>)}
  </nav>;
}
