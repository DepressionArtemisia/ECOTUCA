import { OfficialLogo } from "@/components/brand/official-logo";
import { casaBody, casaFills, casaOpenings, casaTones } from "@/components/brand/casa";

const longDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "America/Sao_Paulo" });

// O morro inteiro aceso fecha a folha: é a mesma cena que a pessoa viu se iluminar na trilha.
function LitHill() {
  const rows = [{ count: 27, y: 74, size: 46 }, { count: 17, y: 44, size: 43 }, { count: 8, y: 17, size: 40 }];
  return <svg viewBox="0 0 1188 122" className="certificate-hill" aria-hidden="true">
    {[...rows].reverse().map(({ count, y, size }) => Array.from({ length: count }, (_, index) => {
      const tone = casaTones[(index * 2 + count) % 5];
      const shape = (index * 3 + count) % 5;
      const [window, door] = casaOpenings[shape];
      return <g key={`${count}-${index}`} transform={`translate(${594 - count * 22.4 + index * 44.8} ${y + (index * 5 + count) % 4 * 2}) scale(${size / 64})`}>
        <polygon points={casaBody[shape]} fill={casaFills[tone]} /><polygon points={door} fill="#3A1A16" /><polygon points={window} fill={tone === "yellow" ? "#FFFFFF" : "#FFE38A"} />
      </g>;
    }))}
  </svg>;
}

// Folha A4 deitada. As medidas seguem a largura da folha, então a tela e a impressão ficam iguais.
export function CertificateSheet({ holder, title, hours, issuedAt, number, site }: {
  holder: string; title: string; hours: number | null; issuedAt: string | null; number: string; site: string;
}) {
  return <div className="certificate-frame"><div className="certificate">
    <div className="certificate-body">
      <div className="certificate-top">
        <p className="certificate-title">Certificado</p>
        <OfficialLogo brand="ecotuca" variant="horizontal" tone="color" size="lg" priority className="certificate-logo" />
      </div>
      <div>
        <p className="certificate-lead">A ECOTUCA, Escola de Ecoturismo do Complexo do Alemão, certifica que</p>
        <p className="certificate-name" data-long={holder.length > 28 || undefined}>{holder}</p>
        <p className="certificate-text">concluiu o curso <b>{title}</b>{hours ? <>, com carga horária de <b>{hours.toLocaleString("pt-BR")} horas</b></> : null}, com aprovação em todas as etapas obrigatórias.</p>
      </div>
      <div className="certificate-foot">
        <p>Rio de Janeiro, {issuedAt ? longDate.format(new Date(issuedAt)) : ""}</p>
        <p>Código <b>{number}</b><br />Confira em {site}/certificado</p>
      </div>
    </div>
    <LitHill />
  </div></div>;
}
