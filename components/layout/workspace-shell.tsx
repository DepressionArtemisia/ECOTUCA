"use client";

import "@/features/student/student.css";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  type LucideIcon, Award, Bell, BookOpen, CalendarDays, ChartNoAxesColumn, ClipboardCheck, Compass,
  DoorOpen, GraduationCap, Home, MapPinned, Megaphone, MessageCircle, Settings, UploadCloud, UserRound, UsersRound
} from "lucide-react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { ThemeToggle } from "@/components/brand/theme-toggle";
import { NavigationMenu } from "@/components/layout/navigation-menu";
import { DemoSessionPill } from "@/components/demo/demo-session-pill";
import { AppAccessGuard } from "@/features/auth/app-access-guard";
import { LogoutButton } from "@/features/auth/logout-button";
import { useAuth } from "@/features/auth/auth-provider";
import { StudentTabs } from "@/components/layout/student-tabs";
import { countUnreadNotices } from "@/lib/data/account-records";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/domain";

const common = [
  { label: "Perfil", href: "/app/perfil", icon: UserRound },
  { label: "Preferências", href: "/app/configuracoes", icon: Settings }
];

type RoleMenu = { name: string; links: { label: string; href: string; icon: LucideIcon; group?: string }[] };

const roles = {
  student: {
    name: "Área do aluno",
    links: [
      { label: "Início", href: "/app/aluno", icon: Home },
      { label: "Trilha", href: "/app/aluno/trilhas", icon: MapPinned },
      { label: "Tarefas da turma", href: "/app/aluno/atividades", icon: ClipboardCheck },
      { label: "Dúvidas", href: "/app/mensagens", icon: MessageCircle },
      { label: "Certificados", href: "/app/aluno/certificados", icon: Award }
    ]
  },
  teacher: {
    name: "Área do professor",
    links: [
      { label: "Início", href: "/app/professor", icon: Home },
      { label: "Turmas", href: "/app/professor/turmas", icon: UsersRound },
      { label: "Avaliações", href: "/app/professor/avaliacoes", icon: ClipboardCheck },
      { label: "Mensagens", href: "/app/mensagens", icon: MessageCircle },
      { label: "Trilhas", href: "/app/professor/trilhas", icon: GraduationCap },
      { label: "Enviar material", href: "/app/professor/conteudos", icon: UploadCloud }
    ]
  },
  guide: {
    name: "Área do guia",
    links: [
      { label: "Início", href: "/app/guia", icon: Home },
      { label: "Agenda", href: "/app/guia/agenda", icon: CalendarDays },
      { label: "Roteiros", href: "/app/guia/roteiros", icon: MapPinned }
    ]
  },
  tourist: {
    name: "Área do visitante",
    links: [
      { label: "Início", href: "/app/turista", icon: Home },
      { label: "Pedidos de visita", href: "/app/turista/reservas", icon: CalendarDays },
      { label: "Roteiros", href: "/roteiros", icon: Compass }
    ]
  },
  admin: {
    name: "Coordenação",
    links: [
      { label: "Visão geral", href: "/app/admin", icon: Home },
      { label: "Mensagens", href: "/app/mensagens", icon: MessageCircle },
      { label: "Avisos", href: "/app/admin/avisos", icon: Megaphone },
      { label: "Indicadores", href: "/app/admin/metricas", icon: ChartNoAxesColumn },
      { label: "Pessoas", href: "/app/admin/usuarios", icon: UsersRound, group: "Alunos e professores" },
      { label: "Aprovações", href: "/app/admin/aprovacoes", icon: ClipboardCheck, group: "Alunos e professores" },
      { label: "Turmas", href: "/app/admin/turmas", icon: CalendarDays, group: "Alunos e professores" },
      { label: "Entrada de alunos", href: "/app/admin/configuracoes", icon: DoorOpen, group: "Alunos e professores" },
      { label: "Trilhas", href: "/app/admin/trilhas", icon: BookOpen, group: "Curso" },
      { label: "Materiais recebidos", href: "/app/admin/conteudos", icon: UploadCloud, group: "Curso" },
      { label: "Certificados", href: "/app/admin/certificados", icon: Award, group: "Curso" }
    ]
  }
};

function resolveRole(pathname: string, context: keyof typeof roles | undefined, userRole: UserRole | undefined) {
  if (context) return context;
  if (pathname.startsWith("/app/aluno")) return "student";
  return userRole === "super_admin" ? "admin" : (userRole === "visitor" ? "student" : (userRole ?? "student"));
}

export function WorkspaceShell({ children, title, roleContext }: {
  children: React.ReactNode;
  title?: string;
  roleContext?: keyof typeof roles;
}) {
  const { user } = useAuth();
  const pathname = usePathname();
  const role: RoleMenu = roles[resolveRole(pathname, roleContext, user?.role)];
  const menu = [...role.links, ...common];
  const groups = [...new Set(role.links.map(({ group }) => group))].map((label) => ({ label, links: role.links.filter(({ group }) => group === label) }));
  // O tema já troca no topo da tela; na lista longa da coordenação, Preferências fica só no menu do celular.
  const sidebar = groups.length > 1 ? [...groups, { label: "Minha conta", links: common.slice(0, 1) }] : [{ label: undefined, links: menu }];
  const toMenuItem = ({ href, label, icon: Icon }: typeof menu[number]) => ({
    href, label, icon: <Icon size={19} strokeWidth={1.75} />
  });
  const currentSection = pathname.replace(/^(\/app\/(?:aluno|professor|admin))\/aulas\/.*/, "$1/trilhas").replace("/admin/relatorios", "/admin/metricas");
  const activeHref = [...menu, { href: "/app/notificacoes" }].filter(({ href }) => currentSection === href || currentSection.startsWith(href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const unread = useQuery({
    queryKey: ["unread-notices", user?.id], enabled: Boolean(user?.id), refetchInterval: 60000, queryFn: () => countUnreadNotices(user!.id!)
  }).data ?? 0;
  // No celular, avisos e perfil do aluno ficam na barra de baixo.
  const tabbed = role === roles.student;
  const showDemo = process.env.NEXT_PUBLIC_SHOW_DEMO_CONTROLS === "true";

  return (
    <div className="workspace">
      <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
      <aside className="workspace-sidebar">
        <Link href="/" className="self-start px-2" aria-label="ECOTUCA, início">
          <Image src="/brand/official/from-manual/png/ecotuca-symbol-yellow-brown-from-manual.png" alt="" width={616} height={609} sizes="88px" priority className="h-[5.5rem] w-auto" />
        </Link>
        <nav aria-label={role.name}>
          <p className="workspace-label mb-2 px-3">{role.name}</p>
          {sidebar.map(({ label: group, links }) => <div key={group ?? "inicio"} className="space-y-0.5">
            {group && <p className="workspace-label px-3 pb-1 pt-3">{group}</p>}
            {links.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} className="workspace-nav-link" aria-current={activeHref === href ? "page" : undefined}>
                <Icon size={19} className="shrink-0" aria-hidden="true" />{label}
              </Link>
            ))}
          </div>)}
        </nav>
        <div className="mt-auto">{user ? <LogoutButton /> : null}</div>
      </aside>
      <div className="min-w-0">
        <header className="workspace-header">
          <div className="workspace-toolbar">
            <BrandLogo className="shrink-0 lg:hidden" />
            <div className="hidden min-w-0 lg:block">
              <p className="workspace-label">{role.name}</p>
              {title && title !== role.name ? <p className="truncate text-sm font-bold">{title}</p> : null}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {showDemo ? <div className="hidden sm:block"><DemoSessionPill /></div> : null}
              <Link href="/app/notificacoes" className={cn("icon-control relative", tabbed && "max-lg:hidden")} aria-label={unread ? `Avisos, ${unread} ${unread === 1 ? "novo" : "novos"}` : "Avisos"}><Bell size={17} aria-hidden="true" />{unread > 0 && <span className="unread-dot" aria-hidden="true">{unread > 9 ? "9+" : unread}</span>}</Link>
              <div className={cn(tabbed && "max-lg:hidden")}><ThemeToggle /></div>
              <NavigationMenu
                label="Menu do painel"
                title={role.name}
                activeHref={activeHref}
                groups={[
                  ...groups.map(({ label, links }) => ({ label, items: links.map(toMenuItem) })),
                  { label: "Minha conta", items: [{ label: role === roles.admin ? "Avisos recebidos" : "Avisos", href: "/app/notificacoes", icon: Bell }, ...common].map(toMenuItem) }
                ]}
                footer={user && <LogoutButton className="w-full" />}
              />
            </div>
          </div>
        </header>
        <main id="conteudo" className="workspace-content" tabIndex={-1}>
          <AppAccessGuard>{children}</AppAccessGuard>
        </main>
        {tabbed && user && !pathname.startsWith("/app/aluno/aulas/") && <StudentTabs activeHref={activeHref} unread={unread} />}
      </div>
    </div>
  );
}
