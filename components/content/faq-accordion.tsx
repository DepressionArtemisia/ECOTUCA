import { ChevronDown } from "lucide-react";

type FaqItem = { question: string; answer: string };

export function FaqAccordion({ items }: { items: FaqItem[] }) {
  return <div className="max-w-4xl">
    {items.map((item) => <details key={item.question} className="question group" name="duvidas">
      <summary>{item.question}<ChevronDown size={22} className="shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
      <p>{item.answer}</p>
    </details>)}
  </div>;
}
