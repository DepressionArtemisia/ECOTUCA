"use client";

import { ArrowDown, ArrowUp, Check, RotateCcw, X } from "lucide-react";
import { useId, useState } from "react";
import type { Activity, Answer, Graded } from "@/lib/data/course";
import { Markdown } from "./markdown";

type Props = { activity: Activity; value: Answer; onChange: (value: Answer) => void; result?: Graded | null; disabled?: boolean };

export const countWords = (text = "") => text.trim() ? text.trim().split(/\s+/).length : 0;
const blanksIn = (text = "") => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]);

export function currentNode(activity: Activity, path: string[] = []) {
  const nodes = activity.config.nodes ?? [];
  let node = nodes.find(({ id }) => id === activity.config.start);
  for (const step of path) node = nodes.find(({ id }) => id === node?.choices.find((choice) => choice.id === step)?.next);
  return node;
}

export function isAnswered({ type, config, ...activity }: Activity, value: Answer): boolean {
  switch (type) {
    case "single_choice": return Boolean(value.choice);
    case "multiple_choice": return Boolean(value.choices?.length);
    case "true_false": return (config.statements ?? []).every(({ id }) => value.values?.[id] !== undefined);
    case "ordering": return Boolean(value.order);
    case "matching": case "classify": return (config.left ?? []).every(({ id }) => value.pairs?.[id]);
    case "fill_blank": return blanksIn(config.text).every((id) => value.blanks?.[id]?.trim());
    case "scenario": return Boolean(value.path?.length) && !currentNode({ type, config, ...activity }, value.path)?.choices.length;
    case "checklist": return (config.items ?? []).every(({ id }) => value.checked?.includes(id));
    default: return countWords(value.text) >= (config.min_words ?? 1);
  }
}

function Mark({ ok }: { ok?: boolean | object }) {
  if (typeof ok !== "boolean") return null;
  return ok
    ? <span className="answer-mark answer-ok"><Check size={16} aria-hidden="true" /><span className="sr-only">Certo</span></span>
    : <span className="answer-mark answer-no"><X size={16} aria-hidden="true" /><span className="sr-only">Errado</span></span>;
}

export function ActivityInput({ activity, value, onChange, result, disabled }: Props) {
  const group = useId();
  const { type, config } = activity;
  const items = result?.items ?? {};

  if (type === "single_choice" || type === "multiple_choice") {
    const many = type === "multiple_choice";
    return <fieldset disabled={disabled} className="answer-list">
      <legend className="answer-help">{many ? "Marque todas as respostas certas." : "Escolha uma resposta."}</legend>
      {(config.options ?? []).map((option) => {
        const checked = many ? Boolean(value.choices?.includes(option.id)) : value.choice === option.id;
        return <label key={option.id} className="answer-option" data-checked={checked || undefined}>
          <input type={many ? "checkbox" : "radio"} name={group} checked={checked} onChange={() => onChange(many
            ? { choices: checked ? value.choices!.filter((id) => id !== option.id) : [...(value.choices ?? []), option.id] }
            : { choice: option.id })} />
          <span className="min-w-0 flex-1">{option.text}</span>
          {checked && <Mark ok={items[option.id]} />}
        </label>;
      })}
    </fieldset>;
  }

  if (type === "true_false") return <div className="answer-list">
    {(config.statements ?? []).map((statement) => <fieldset key={statement.id} disabled={disabled} className="answer-row">
      <legend className="sr-only">{statement.text}</legend>
      <p className="min-w-0 flex-1" aria-hidden="true">{statement.text}</p>
      <div className="flex items-center gap-2">
        {([[true, "Verdadeiro"], [false, "Falso"]] as const).map(([option, label]) => <label key={label} className="answer-chip" data-checked={value.values?.[statement.id] === option || undefined}>
          <input type="radio" className="sr-only" name={`${group}-${statement.id}`} checked={value.values?.[statement.id] === option}
            onChange={() => onChange({ values: { ...value.values, [statement.id]: option } })} />{label}
        </label>)}
        <Mark ok={items[statement.id]} />
      </div>
    </fieldset>)}
  </div>;

  if (type === "ordering") {
    const entries = config.items ?? [];
    const order = value.order ?? entries.map(({ id }) => id);
    const move = (from: number, to: number) => {
      const next = [...order];
      [next[from], next[to]] = [next[to], next[from]];
      onChange({ order: next });
    };
    return <div>
      <p className="answer-help">Use as setas para colocar na ordem certa, de cima para baixo.</p>
      <ol className="answer-list mt-2">
        {order.map((id, index) => {
          const text = entries.find((item) => item.id === id)?.text ?? id;
          return <li key={id} className="answer-row flex-nowrap">
            <span className="answer-number" aria-hidden="true">{index + 1}</span>
            <span className="min-w-0 flex-1">{text}</span>
            <Mark ok={items[id]} />
            <span className="flex shrink-0 gap-1">
              <button type="button" className="icon-control" disabled={disabled || index === 0} onClick={() => move(index, index - 1)} aria-label={`Subir: ${text}`}><ArrowUp size={17} aria-hidden="true" /></button>
              <button type="button" className="icon-control" disabled={disabled || index === order.length - 1} onClick={() => move(index, index + 1)} aria-label={`Descer: ${text}`}><ArrowDown size={17} aria-hidden="true" /></button>
            </span>
          </li>;
        })}
      </ol>
    </div>;
  }

  if (type === "matching" || (type === "classify" && (config.right?.length ?? 0) > 4)) return <PairInput activity={activity} value={value} onChange={onChange} result={result} disabled={disabled} />;

  if (type === "classify") return <div className="answer-list">
    {(config.left ?? []).map((left) => <fieldset key={left.id} disabled={disabled} className="answer-row">
      <legend className="sr-only">{left.text}</legend>
      <p className="w-full font-bold" aria-hidden="true">{left.text}</p>
      <div className="flex flex-wrap items-center gap-2">
        {(config.right ?? []).map((right) => <label key={right.id} className="answer-chip" data-checked={value.pairs?.[left.id] === right.id || undefined}>
          <input type="radio" className="sr-only" name={`${group}-${left.id}`} checked={value.pairs?.[left.id] === right.id}
            onChange={() => onChange({ pairs: { ...value.pairs, [left.id]: right.id } })} />{right.text}
        </label>)}
        <Mark ok={items[left.id]} />
      </div>
    </fieldset>)}
  </div>;

  if (type === "fill_blank") {
    const ids = blanksIn(config.text);
    return <div>
      {config.bank?.length ? <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Palavras para usar">
        {config.bank.map((word) => <button key={word} type="button" className="answer-chip" disabled={disabled} onClick={() => {
          const empty = ids.find((id) => !value.blanks?.[id]?.trim());
          if (empty) onChange({ blanks: { ...value.blanks, [empty]: word } });
        }}>{word}</button>)}
      </div> : null}
      <p className="leading-[3.2]">
        {(config.text ?? "").split(/(\{\{\w+\}\})/).map((part, index) => {
          const id = /^\{\{(\w+)\}\}$/.exec(part)?.[1];
          if (!id) return <span key={index} className="whitespace-pre-wrap">{part}</span>;
          return <span key={index} className="inline-flex max-w-full items-center gap-1 align-middle">
            <input className="field-control w-44 max-w-full" disabled={disabled} maxLength={120} autoComplete="off" aria-label={`Lacuna ${ids.indexOf(id) + 1}`}
              value={value.blanks?.[id] ?? ""} onChange={(event) => onChange({ blanks: { ...value.blanks, [id]: event.target.value } })} />
            <Mark ok={items[id]} />
          </span>;
        })}
      </p>
    </div>;
  }

  if (type === "scenario") {
    const path = value.path ?? [];
    const node = currentNode(activity, path);
    return <div className="space-y-4">
      {path.map((step, index) => {
        const past = currentNode(activity, path.slice(0, index));
        const verdict = items[step];
        return <div key={step} className="scenario-step">
          {past && <Markdown>{past.text}</Markdown>}
          <p className="mt-3 font-bold">Você decidiu: {past?.choices.find(({ id }) => id === step)?.text}</p>
          {verdict && typeof verdict === "object" && verdict.feedback && <p className="scenario-feedback" data-good={(verdict.score ?? 0) >= .75 || undefined}>{verdict.feedback}</p>}
        </div>;
      })}
      {node && <div className="scenario-step scenario-now" aria-live="polite">
        <Markdown>{node.text}</Markdown>
        {node.choices.length > 0 && <div className="mt-4 grid gap-2" role="group" aria-label="O que você faz?">
          <p className="answer-help">O que você faz?</p>
          {node.choices.map((choice) => <button key={choice.id} type="button" disabled={disabled} className="answer-option text-left"
            onClick={() => onChange({ path: [...path, choice.id] })}>{choice.text}</button>)}
        </div>}
      </div>}
      {path.length > 0 && !disabled && <button type="button" className="inline-action text-sm" onClick={() => onChange({ path: [] })}><RotateCcw size={16} aria-hidden="true" /> Recomeçar o caso</button>}
    </div>;
  }

  if (type === "checklist") return <fieldset disabled={disabled} className="answer-list">
    <legend className="answer-help">Marque cada item depois de fazer.</legend>
    {(config.items ?? []).map((item) => {
      const checked = Boolean(value.checked?.includes(item.id));
      return <label key={item.id} className="answer-option" data-checked={checked || undefined}>
        <input type="checkbox" checked={checked} onChange={() => onChange({ checked: checked ? value.checked!.filter((id) => id !== item.id) : [...(value.checked ?? []), item.id] })} />
        <span className="min-w-0 flex-1">{item.text}</span>
      </label>;
    })}
  </fieldset>;

  const words = countWords(value.text);
  const minimum = config.min_words ?? 1;
  return <div>
    {config.criteria?.length ? <div className="mb-3">
      <p className="font-bold">O que o professor vai observar</p>
      <ul className="mt-1 list-disc space-y-1 pl-5">{config.criteria.map((item) => <li key={item}>{item}</li>)}</ul>
    </div> : null}
    <label className="block font-bold">Sua resposta
      <textarea rows={type === "open_text" ? 9 : 5} maxLength={20000} disabled={disabled} className="field-control mt-2 w-full font-normal"
        aria-describedby={`${group}-count`} value={value.text ?? ""} onChange={(event) => onChange({ text: event.target.value })} />
    </label>
    <p id={`${group}-count`} className="mt-1 text-sm text-[var(--muted)]">{words} {words === 1 ? "palavra" : "palavras"}{words < minimum ? `. Escreva pelo menos ${minimum}.` : ""}</p>
  </div>;
}

function PairInput({ activity: { type, config }, value, onChange, result, disabled }: Props) {
  const left = config.left ?? [];
  const right = config.right ?? [];
  const pairs = value.pairs ?? {};
  const [chosen, setChosen] = useState<string | null>(null);
  // Sem linha escolhida, a resposta vai para a primeira vazia.
  const active = disabled ? undefined : chosen ?? left.find(({ id }) => !pairs[id])?.id;
  const used = new Set(Object.values(pairs));
  return <div>
    <p className="answer-help mb-2">{disabled ? "Seus pares" : type === "matching" ? "Toque numa linha e depois na resposta que combina com ela." : "Toque numa linha e depois no grupo certo."}</p>
    <ul className="answer-list">{left.map((item) => {
      const answer = right.find(({ id }) => id === pairs[item.id]);
      return <li key={item.id}><button type="button" className="pair-row" disabled={disabled} aria-pressed={active === item.id} data-active={active === item.id || undefined} onClick={() => setChosen(item.id)}>
        <span className="min-w-0 font-bold">{item.text}</span>
        <span className="pair-slot"><span className="pair-slot min-w-0" data-filled={answer ? true : undefined}>{answer?.text ?? "Falta escolher"}</span><Mark ok={result?.items?.[item.id]} /></span>
      </button></li>;
    })}</ul>
    {!disabled && <div className="pair-bank" role="group" aria-label={active ? `Respostas para: ${left.find(({ id }) => id === active)?.text}` : "Respostas"}>
      {right.map((option) => <button key={option.id} type="button" className="answer-chip" disabled={!active} data-used={(type === "matching" && used.has(option.id)) || undefined}
        onClick={() => { onChange({ pairs: { ...pairs, [active!]: option.id } }); setChosen(null); }}>{option.text}</button>)}
    </div>}
  </div>;
}
