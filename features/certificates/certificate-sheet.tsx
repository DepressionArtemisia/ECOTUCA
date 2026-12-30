import { BrandStripe } from "@/components/brand/brand-stripe";
import { OfficialLogo } from "@/components/brand/official-logo";

const longDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "America/Sao_Paulo" });

// Folha A4 deitada. As medidas seguem a largura da folha, então a tela e a impressão ficam iguais.
export function CertificateSheet({ holder, title, hours, issuedAt, number, site }: {
  holder: string; title: string; hours: number | null; issuedAt: string | null; number: string; site: string;
}) {
  return <div className="certificate-frame"><div className="certificate">
    <BrandStripe className="certificate-stripe" />
    <div className="certificate-body">
      <OfficialLogo brand="ecotuca" variant="horizontal" tone="color" size="lg" priority className="certificate-logo" />
      <p className="certificate-lead">A ECOTUCA, Escola de Ecoturismo do Complexo do Alemão, certifica que</p>
      <p className="certificate-name" data-long={holder.length > 28 || undefined}>{holder}</p>
      <p className="certificate-text">concluiu o curso <b>{title}</b>{hours ? <>, com carga horária de <b>{hours.toLocaleString("pt-BR")} horas</b></> : null}, com aprovação em todas as etapas obrigatórias.</p>
      <div className="certificate-foot">
        <p>Rio de Janeiro, {issuedAt ? longDate.format(new Date(issuedAt)) : ""}</p>
        <p>Código <b>{number}</b><br />Confira em {site}/certificado</p>
      </div>
    </div>
    <BrandStripe className="certificate-stripe" />
  </div></div>;
}
