export const tamanhoPagina = 50;

export function Paginacao({ pagina, quantidade, ocupado, mudar, lista = "unidades" }: {
  lista?: string;
  pagina: number;
  quantidade: number;
  ocupado: boolean;
  mudar: (pagina: number) => void;
}) {
  if (!pagina && quantidade < tamanhoPagina) return null;
  return (
    <nav aria-label={`Páginas de ${lista}`} className="flex flex-wrap items-center gap-3">
      <button type="button" className="action-secondary" disabled={ocupado || !pagina}
        onClick={() => mudar(pagina - 1)}>Anterior</button>
      <span aria-live="polite">Página {pagina + 1}</span>
      <button type="button" className="action-secondary" disabled={ocupado || quantidade < tamanhoPagina}
        onClick={() => mudar(pagina + 1)}>Próxima</button>
    </nav>
  );
}
