// Faixa de seis cores do rodapé das páginas do manual da marca.
export function BrandStripe({ className }: { className?: string }) {
  return (
    <div className={className ? `brand-stripe ${className}` : "brand-stripe"} aria-hidden="true">
      <span /><span /><span /><span /><span /><span />
    </div>
  );
}
