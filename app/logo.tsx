// Mostra /logo-offfood.png sem as margens transparentes do arquivo (1024x1024).
// Cada viewBox é a área ocupada pelo desenho; a proporção é sempre preservada.
// Se trocar a imagem da logo, ajuste estes números.
function Recorte({ area, className }: { area: string; className: string }) {
  return (
    <svg viewBox={area} aria-hidden className={`w-auto shrink-0 ${className}`}>
      <image href="/logo-offfood.png" width="1024" height="1024" />
    </svg>
  );
}

// Casinha e nome lado a lado, para cabeçalhos.
export function LogoCabecalho() {
  return (
    <span role="img" aria-label="OffFood" className="flex shrink-0 items-center gap-1.5">
      <Recorte area="329 150 366 506" className="h-12 object-contain sm:h-14" />
      <Recorte area="219 706 586 115" className="h-6 object-contain sm:h-7" />
    </span>
  );
}

// Logo completa (casinha em cima do nome), para a tela de login.
export function LogoCompleta() {
  return (
    <span role="img" aria-label="OffFood" className="flex justify-center">
      <Recorte area="219 150 586 671" className="h-24 object-contain" />
    </span>
  );
}
