/**
 * Aparece no instante do clique, enquanto os dados da tela não chegam.
 * Usado pelos loading.tsx: um por área, porque o Next só mostra o aviso
 * quando muda o trecho do endereço logo abaixo do arquivo.
 */
export function CarregandoTela() {
  return (
    <div data-carregando role="status" className="esqueleto">
      <span className="sr-only">Carregando a tela…</span>
      <div aria-hidden className="h-8 w-56 max-w-[70%]" />
      <div aria-hidden className="mt-3 h-4 w-96 max-w-full" />
      <div aria-hidden className="mt-8 h-14" />
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} aria-hidden className="mt-3 h-20" />
      ))}
    </div>
  );
}
