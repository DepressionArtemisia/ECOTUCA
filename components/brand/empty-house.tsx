import Link from "next/link";
import type { ReactNode } from "react";
import { Casa } from "@/components/brand/casa";

/** Lista vazia: diz o que aparece ali e para onde ir agora. */
export function EmptyHouse({ title, children, href, action }: { title: string; children: ReactNode; href?: string; action?: string }) {
  return <div className="grid justify-items-start gap-2 py-4">
    <Casa dim shape={1} className="w-20" />
    <h2 className="text-card-title mt-2">{title}</h2>
    <p className="max-w-[34em] text-[var(--muted)]">{children}</p>
    {href && <Link href={href} className="text-link mt-1">{action}</Link>}
  </div>;
}
