import { Casa, casaTones, type CasaTone } from "@/components/brand/casa";

const toneNames: Record<CasaTone, string> = { coral: "Coral", yellow: "Amarela", blue: "Azul", orange: "Laranja", mint: "Verde" };
const shapeNames = ["telhado de uma água", "telhado de duas águas", "laje", "caixa-d'água", "telhado alto"];

/** O aluno escolhe a própria casa. Ela marca onde ele está na trilha, no lugar de foto. */
export function HousePicker({ tone, shape, onChange }: { tone: CasaTone; shape: number; onChange: (avatar: string) => void }) {
  return <div className="house-picker">
    <Casa tone={tone} shape={shape} lit className="house-picker-big" />
    <div className="grid min-w-0 gap-3">
      <fieldset><legend className="font-bold">Formato</legend>
        <div className="mt-1.5 flex flex-wrap gap-1.5">{shapeNames.map((name, index) => <label key={name} className="house-choice" data-checked={shape === index || undefined}>
          <input type="radio" name="casa-formato" className="sr-only" checked={shape === index} onChange={() => onChange(`${tone}-${index}`)} />
          <Casa tone={tone} shape={index} className="w-9" /><span className="sr-only">{name}</span>
        </label>)}</div>
      </fieldset>
      <fieldset><legend className="font-bold">Cor</legend>
        <div className="mt-1.5 flex flex-wrap gap-1.5">{casaTones.map((name) => <label key={name} className="house-choice" data-checked={tone === name || undefined}>
          <input type="radio" name="casa-cor" className="sr-only" checked={tone === name} onChange={() => onChange(`${name}-${shape}`)} />
          <Casa tone={name} shape={shape} className="w-9" /><span className="sr-only">{toneNames[name]}</span>
        </label>)}</div>
      </fieldset>
    </div>
  </div>;
}
