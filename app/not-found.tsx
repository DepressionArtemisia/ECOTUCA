import Link from "next/link";
import { Casa } from "@/components/brand/casa";
import { PublicShell } from "@/components/layout/public-shell";

export default function NotFound() {
  return (
    <PublicShell>
      <section className="site-container page-body min-h-[58vh]">
        <Casa dim shape={2} className="w-28" />
        <h1 className="display-2 mt-6">Aqui não tem casa.</h1>
        <p className="mt-5 max-w-[32em] text-lg text-[var(--muted)]">Esta página não existe ou mudou de endereço. Confira o link ou siga por um destes caminhos.</p>
        <div className="page-actions !mt-8">
          <Link href="/" className="cta-primary">Ir para o início</Link>
          <Link href="/app" className="cta-secondary">Abrir meu painel</Link>
        </div>
      </section>
    </PublicShell>
  );
}
