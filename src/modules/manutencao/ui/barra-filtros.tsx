import { SlidersHorizontal } from "lucide-react";
import { PRIORIDADES, ROTULO_PRIORIDADE, ROTULO_STATUS, STATUS } from "../regras";

type SP = Record<string, string | string[] | undefined>;
const um = (v: SP[string]) => (typeof v === "string" ? v : "");
const sel = "min-h-11 rounded-md border border-borda-controle bg-superficie px-2";

/** Filtros da lista (formulário GET: o endereço pode ser favoritado e compartilhado). */
export function BarraFiltros({
  valores,
  categorias,
  locais,
  responsaveis,
}: {
  valores: SP;
  categorias: { id: string; nome: string }[];
  locais: { id: string; rotulo: string }[];
  responsaveis: { id: string; nome: string }[];
}) {
  const aberto = Object.keys(valores).some((k) => !["q"].includes(k));
  return (
    <details className="mb-4 rounded-lg border border-borda bg-superficie" open={aberto}>
      <summary className="flex min-h-12 cursor-pointer items-center gap-2 px-4 font-semibold">
        <SlidersHorizontal aria-hidden className="size-5" /> Filtrar
      </summary>
      <form className="grid gap-3 border-t border-borda p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Buscar
          <input name="q" defaultValue={um(valores.q)} placeholder="Protocolo, descrição ou local" className={sel} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Status
          <select name="status" defaultValue={um(valores.status)} className={sel}>
            <option value="">Abertos</option>
            <option value="todos">Todos</option>
            {STATUS.map((s) => <option key={s} value={s}>{ROTULO_STATUS[s]}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Prioridade
          <select name="prioridade" defaultValue={um(valores.prioridade)} className={sel}>
            <option value="">Todas</option>
            {PRIORIDADES.map((p) => <option key={p} value={p}>{ROTULO_PRIORIDADE[p]}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Prazo
          <select name="prazo" defaultValue={um(valores.prazo)} className={sel}>
            <option value="">Qualquer</option>
            <option value="vencidos">Vencidos</option>
            <option value="vencendo">Vencendo em 24 h</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Categoria
          <select name="categoria" defaultValue={um(valores.categoria)} className={sel}>
            <option value="">Todas</option>
            {categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Local
          <select name="local" defaultValue={um(valores.local)} className={sel}>
            <option value="">Todos</option>
            {locais.map((l) => <option key={l.id} value={l.id}>{l.rotulo}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Responsável
          <select name="responsavel" defaultValue={um(valores.responsavel)} className={sel}>
            <option value="">Qualquer</option>
            <option value="eu">Comigo</option>
            {responsaveis.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-sm font-semibold">
            De
            <input type="date" name="de" defaultValue={um(valores.de)} className={sel} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Até
            <input type="date" name="ate" defaultValue={um(valores.ate)} className={sel} />
          </label>
        </div>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
          <button type="submit" className="min-h-11 rounded-md bg-primaria px-4 font-semibold text-primaria-texto">Aplicar filtros</button>
          <a href="?" className="inline-flex min-h-11 items-center px-3 font-semibold">Limpar</a>
        </div>
      </form>
    </details>
  );
}
