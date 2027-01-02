"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Casa, casaTones } from "@/components/brand/casa";
import { buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/features/auth/auth-provider";
import { getAccessDecision, type AccessDecision } from "@/lib/auth/access-policy";
import {
  isDemoSessionAllowedInEnforcedAccess,
  shouldEnforceAppAccess
} from "@/lib/auth/runtime";

export function AppAccessGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, loading } = useAuth();

  if (!shouldEnforceAppAccess()) return <>{children}</>;

  if (loading) {
    return <div role="status" className="opening">
      <span className="sr-only">Abrindo seu painel</span>
      {casaTones.map((tone, index) => <Casa key={tone} tone={tone} shape={index} lit />)}
    </div>;
  }

  const decision = getAccessDecision(user, pathname, {
    allowDemoSource: isDemoSessionAllowedInEnforcedAccess()
  });

  if (decision.allowed) return <>{children}</>;
  return <AccessDeniedPanel decision={decision} pathname={pathname} />;
}

function AccessDeniedPanel({ decision, pathname }: { decision: AccessDecision; pathname: string }) {
  const copy = accessDeniedCopy(decision);
  const href = copy.href === "/entrar" ? `/entrar?next=${encodeURIComponent(pathname)}` : copy.href;
  return (
    <AccessStatePanel title={copy.title} text={copy.text}>
      <div className="mt-6 flex flex-wrap gap-2">
        <Link href={href} className={buttonVariants({ variant: "primary" })}>
          {copy.action}
          <ArrowRight size={17} />
        </Link>
        <Link href="/contato" className={buttonVariants({ variant: "outline" })}>
          Falar com a coordenação
        </Link>
      </div>
    </AccessStatePanel>
  );
}

function AccessStatePanel({
  title,
  text,
  children
}: {
  title: string;
  text: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="max-w-3xl py-6">
      <Casa dim shape={2} className="w-24" />
      <h1 className="display-3 mt-4">{title}</h1>
      <p className="mt-3 max-w-[34em] text-lg text-[var(--muted)]">{text}</p>
      {children}
    </section>
  );
}

function accessDeniedCopy(decision: AccessDecision) {
  if (decision.reason === "status_pending") {
    return {
      title: "Cadastro em análise",
      text: "Seu perfil já foi recebido e precisa da aprovação da coordenação antes de acessar esta área.",
      action: "Ver status",
      href: "/app/aguardando-aprovacao"
    };
  }

  if (decision.reason === "status_denied") {
    return { title: "Acesso indisponível", text: "Consulte a situação da sua conta para saber os próximos passos.", action: "Consultar situação", href: "/app/aguardando-aprovacao" };
  }

  if (decision.reason === "role_denied") {
    return {
      title: "Esta área não é sua",
      text: "Esta página é de outro perfil da plataforma. Volte para o seu painel ou entre com outra conta.",
      action: "Entrar com outra conta",
      href: "/entrar"
    };
  }

  if (decision.reason === "demo_source_denied") {
    return {
      title: "Sessão real necessária",
      text: "Entre com o e-mail da sua conta ECOTUCA para abrir o painel.",
      action: "Entrar na plataforma",
      href: "/entrar"
    };
  }

  return {
    title: "Entre para continuar",
    text: "Esta página faz parte do painel. Entre com a sua conta para abrir.",
    action: "Entrar",
    href: "/entrar"
  };
}
