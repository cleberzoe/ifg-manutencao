/**
 * Enfeite da página inicial. No visual IFG é a malha de módulos da marca acendendo;
 * no Liquid Glass os quatro primeiros viram gotas de vidro (ver .mosaico em visual.css).
 */
const FORCA = [0.9, 0.35, 0.7, 1, 0.8, 0.5, 0.85, 1, 0.6, 1, 0.3, 0.9, 0.55, 1, 0.75, 0.6, 0.4, 0.95, 0.7, 1, 0.25, 0.6, 0.8, 0.5, 0.9];
const PONTO = 8;

export function Mosaico() {
  return (
    <div className="mosaico" aria-hidden>
      {FORCA.map((o, i) => (
        <span
          key={i}
          className={i === PONTO ? "ponto" : undefined}
          style={{ "--o": i === PONTO ? 1 : o, "--d": `${((i % 5) + Math.floor(i / 5)) * 20}ms` } as React.CSSProperties}
        />
      ))}
    </div>
  );
}
