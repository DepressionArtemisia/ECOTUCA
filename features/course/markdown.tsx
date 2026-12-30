import { isValidElement, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { BookMarked, Landmark, Lightbulb, MapPin, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

const callouts = {
  PERIGO: { label: "Atenção", icon: TriangleAlert, tone: "callout-coral" },
  DICA: { label: "Dica", icon: Lightbulb, tone: "callout-yellow" },
  HISTORIA: { label: "História do lugar", icon: Landmark, tone: "callout-blue" },
  CAMPO: { label: "Faça no território", icon: MapPin, tone: "callout-mint" },
  FONTE: { label: "Fontes", icon: BookMarked, tone: "callout-plain" }
} as const;

// Marca de destaque no começo de uma citação: > [!PERIGO] Título
function readCallout(children: ReactNode) {
  const blocks = (Array.isArray(children) ? children : [children]).filter((child) => isValidElement(child));
  const first = blocks[0];
  if (!isValidElement<{ children?: ReactNode }>(first)) return null;
  const parts = ([] as ReactNode[]).concat(first.props.children as ReactNode);
  const match = typeof parts[0] === "string" ? /^\s*\[!(PERIGO|DICA|HISTORIA|CAMPO|FONTE)\][ \t]*([^\n]*)\n?/.exec(parts[0]) : null;
  if (!match) return null;
  const kind = callouts[match[1] as keyof typeof callouts];
  const rest = [(parts[0] as string).slice(match[0].length), ...parts.slice(1)];
  return { kind, title: match[2].trim() || kind.label, first: rest.some((part) => part !== "") ? rest : null, others: blocks.slice(1) };
}

export function Markdown({ children, className }: { children: string; className?: string }) {
  return <div className={cn("course-prose", className)}>
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
      blockquote({ children: content }) {
        const found = readCallout(content);
        if (!found) return <blockquote>{content}</blockquote>;
        const Icon = found.kind.icon;
        return <aside className={cn("callout", found.kind.tone)}>
          <p className="callout-title"><Icon size={18} aria-hidden="true" />{found.title}</p>
          {found.first && <p>{found.first}</p>}
          {found.others}
        </aside>;
      },
      a({ href, children: content }) {
        const external = /^https?:/.test(href ?? "");
        return <a href={href} {...(external ? { target: "_blank", rel: "noreferrer" } : {})}>{content}{external && <span className="sr-only"> (abre em nova aba)</span>}</a>;
      },
      table({ children: content }) { return <div className="course-table" tabIndex={0} role="region" aria-label="Tabela"><table>{content}</table></div>; },
      // eslint-disable-next-line @next/next/no-img-element
      img({ src, alt }) { return <img src={typeof src === "string" ? src : undefined} alt={alt ?? ""} loading="lazy" />; }
    }}>{children}</ReactMarkdown>
  </div>;
}
