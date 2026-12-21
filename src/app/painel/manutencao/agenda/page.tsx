import Link from "next/link";
import { CalendarPlus, ChevronLeft, ChevronRight, Hammer, Inbox, Repeat, Truck, Ban } from "lucide-react";
import { db } from "@/core/db";
import { env } from "@/core/env";
import { exigirPermissao } from "@/core/auth/sessao";
import { achatarArvore, arvoreDeLocais } from "@/core/locais/servico";
import { TituloPagina } from "@/ui/components/titulo";
import { cn } from "@/core/util";
import { P } from "@/modules/manutencao/permissoes";
import { itensDaAgenda, type ItemAgenda } from "@/modules/manutencao/servicos/agenda";
import { chaveDia, deChaveDia, fmt, inicioDaSemana, inicioDoDia, inicioDoMes, mesmoMes, somarDias, somarMeses } from "@/modules/manutencao/datas";
import { FormularioEvento } from "@/modules/manutencao/ui/formulario-evento";
import { gerarTokenAgendaAcao } from "@/modules/manutencao/acoes-agenda";

export const metadata = { title: "Agenda" };

type Visao = "dia" | "semana" | "mes" | "lista";
const VISOES: [Visao, string][] = [["dia", "Dia"], ["semana", "Semana"], ["mes", "Mês"], ["lista", "Lista"]];

function IconeItem({ i }: { i: ItemAgenda }) {
  const I = i.tipo === "chamado" ? Inbox : i.tipo === "ordem" ? Repeat : i.subtipo === "INDISPONIBILIDADE" ? Ban : i.subtipo === "VISITA_TERCEIRO" ? Truck : Hammer;
  return <I aria-hidden className="size-4 shrink-0" />;
}
const COR: Record<ItemAgenda["tipo"], string> = {
  chamado: "border-l-info bg-info-sutil text-info",
  ordem: "border-l-sucesso-borda bg-sucesso-sutil text-sucesso",
  evento: "border-l-alerta bg-alerta-sutil text-alerta",
};
const ROTULO_TIPO = { chamado: "Chamado", ordem: "Preventiva", evento: "Evento" };

function Item({ i, compacto = false }: { i: ItemAgenda; compacto?: boolean }) {
  return (
    <Link href={i.href} className={cn("flex items-start gap-1.5 rounded border-l-4 px-2 py-1 text-sm no-underline", COR[i.tipo])}>
      <IconeItem i={i} />
      <span className="min-w-0">
        <span className="sr-only">{ROTULO_TIPO[i.tipo]}: </span>
        {!i.diaInteiro && <span className="font-semibold tabular-nums">{fmt.hora.format(i.inicio)} </span>}
        <span className={compacto ? "line-clamp-1" : ""}>{i.titulo}</span>
        {!compacto && i.local && <span className="block text-xs opacity-80">{i.local} · {i.situacao}</span>}
      </span>
    </Link>
  );
}

export default async function Agenda({ searchParams }: PageProps<"/painel/manutencao/agenda">) {
  const u = await exigirPermissao(P.agendaVer);
  const sp = await searchParams;
  const visao: Visao = (["dia", "semana", "mes", "lista"] as const).find((v) => v === sp.v) ?? "semana";
  const ref = typeof sp.d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.d) ? deChaveDia(sp.d) : inicioDoDia(new Date());
  const meus = sp.meus === "1";

  let inicio: Date, fim: Date, anterior: Date, proximo: Date, titulo: string;
  if (visao === "dia") {
    inicio = inicioDoDia(ref); fim = somarDias(inicio, 1); anterior = somarDias(inicio, -1); proximo = fim; titulo = fmt.diaLongo.format(inicio);
  } else if (visao === "semana") {
    inicio = inicioDaSemana(ref); fim = somarDias(inicio, 7); anterior = somarDias(inicio, -7); proximo = fim;
    titulo = `Semana de ${fmt.diaLongo.format(inicio)}`;
  } else if (visao === "mes") {
    const m = inicioDoMes(ref); inicio = inicioDaSemana(m); fim = somarDias(inicio, 42); anterior = somarMeses(m, -1); proximo = somarMeses(m, 1); titulo = fmt.mesAno.format(m);
  } else {
    inicio = inicioDoDia(ref); fim = somarDias(inicio, 30); anterior = somarDias(inicio, -30); proximo = fim; titulo = "Próximos 30 dias";
  }
  const itens = await itensDaAgenda(inicio, fim, meus ? { usuarioId: u.id } : {});
  const porDia = new Map<string, ItemAgenda[]>();
  for (const i of itens) porDia.set(chaveDia(i.inicio), [...(porDia.get(chaveDia(i.inicio)) ?? []), i]);
  const hoje = chaveDia(new Date());
  const link = (o: Record<string, string>) => `?${new URLSearchParams({ v: visao, d: chaveDia(ref), ...(meus ? { meus: "1" } : {}), ...o })}`;

  const podeGerenciar = u.pode(P.agendaGerenciar);
  const [locais, fornecedores, conta] = await Promise.all([
    podeGerenciar ? arvoreDeLocais(true) : Promise.resolve([]),
    podeGerenciar ? db.fornecedor.findMany({ where: { ativo: true }, select: { id: true, razaoSocial: true } }) : Promise.resolve([]),
    db.usuario.findUnique({ where: { id: u.id }, select: { tokenAgenda: true } }),
  ]);
  const base = env().APP_URL.replace(/\/$/, "");
  const urlIcal = conta?.tokenAgenda ? `${base}/api/manutencao/agenda/ical?token=${conta.tokenAgenda}` : null;

  const dias = (n: number) => Array.from({ length: n }, (_, k) => somarDias(inicio, k));

  return (
    <>
      <TituloPagina titulo="Agenda" descricao="Chamados agendados, serviços preventivos, visitas de empresas e espaços indisponíveis." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Visão" className="inline-flex overflow-hidden rounded-md border border-borda-controle">
          {VISOES.map(([v, r]) => (
            <Link key={v} href={`?${new URLSearchParams({ v, d: chaveDia(ref), ...(meus ? { meus: "1" } : {}) })}`} aria-current={v === visao ? "page" : undefined}
              className={cn("inline-flex min-h-11 items-center px-4 font-semibold no-underline", v === visao ? "bg-primaria text-primaria-texto" : "text-texto hover:bg-bg-sutil")}>
              {r}
            </Link>
          ))}
        </div>
        <Link href={link({ d: chaveDia(anterior) })} className="inline-flex size-11 items-center justify-center rounded-md hover:bg-bg-sutil"><ChevronLeft aria-hidden /><span className="sr-only">Anterior</span></Link>
        <Link href={link({ d: hoje })} className="inline-flex min-h-11 items-center rounded-md px-3 font-semibold">Hoje</Link>
        <Link href={link({ d: chaveDia(proximo) })} className="inline-flex size-11 items-center justify-center rounded-md hover:bg-bg-sutil"><ChevronRight aria-hidden /><span className="sr-only">Próximo</span></Link>
        <h2 className="text-lg font-semibold first-letter:uppercase">{titulo}</h2>
        <Link href={`?${new URLSearchParams({ v: visao, d: chaveDia(ref), ...(meus ? {} : { meus: "1" }) })}`} className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-md border border-borda-controle px-3 text-sm font-semibold no-underline text-texto" role="switch" aria-checked={meus}>
          <span aria-hidden className={cn("size-4 rounded border-2", meus ? "border-primaria bg-primaria" : "border-borda")} /> Só o que é meu
        </Link>
      </div>

      <p className="mb-3 flex flex-wrap gap-4 text-sm">
        {(["chamado", "ordem", "evento"] as const).map((t) => (
          <span key={t} className="inline-flex items-center gap-2"><span aria-hidden className={cn("h-4 w-1.5 rounded", { chamado: "bg-info-700", ordem: "bg-verde-700", evento: "bg-alerta-600" }[t])} />{ROTULO_TIPO[t]}</span>
        ))}
      </p>

      {visao === "mes" && (
        <div className="overflow-x-auto">
          <div className="grid min-w-[720px] grid-cols-7 overflow-hidden rounded-lg border border-borda bg-borda gap-px">
            {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((d) => <div key={d} className="bg-bg-sutil px-2 py-1 text-sm font-semibold">{d}</div>)}
            {dias(42).map((d) => {
              const k = chaveDia(d);
              const lista = porDia.get(k) ?? [];
              return (
                <div key={k} className={cn("min-h-28 bg-superficie p-1", !mesmoMes(d, inicioDoMes(ref)) && "opacity-50")}>
                  <Link href={`?v=dia&d=${k}`} className={cn("mb-1 inline-flex size-7 items-center justify-center rounded-full text-sm font-semibold no-underline", k === hoje ? "bg-primaria text-primaria-texto" : "text-texto")}>{fmt.dia.format(d)}</Link>
                  <div className="flex flex-col gap-1">
                    {lista.slice(0, 3).map((i) => <Item key={i.tipo + i.id} i={i} compacto />)}
                    {lista.length > 3 && <Link href={`?v=dia&d=${k}`} className="text-xs font-semibold">+{lista.length - 3} mais</Link>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {visao === "semana" && (
        <div className="grid gap-3 md:grid-cols-7">
          {dias(7).map((d) => {
            const k = chaveDia(d);
            return (
              <section key={k} aria-label={fmt.diaLongo.format(d)} className={cn("rounded-lg border bg-superficie p-2", k === hoje ? "border-primaria" : "border-borda")}>
                <h3 className="mb-2 text-sm font-semibold first-letter:uppercase"><Link href={`?v=dia&d=${k}`} className="text-texto no-underline">{fmt.diaSemana.format(d)}</Link></h3>
                <div className="flex flex-col gap-1">
                  {(porDia.get(k) ?? []).map((i) => <Item key={i.tipo + i.id} i={i} compacto />)}
                  {!(porDia.get(k) ?? []).length && <p className="text-xs text-texto-suave">Livre</p>}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {(visao === "dia" || visao === "lista") && (
        <div className="flex flex-col gap-4">
          {[...porDia.entries()].map(([k, lista]) => (
            <section key={k} aria-label={fmt.diaLongo.format(deChaveDia(k))}>
              {visao === "lista" && <h3 className="mb-2 font-semibold first-letter:uppercase">{fmt.diaLongo.format(deChaveDia(k))}</h3>}
              <ul className="flex flex-col gap-2">{lista.map((i) => <li key={i.tipo + i.id}><Item i={i} /></li>)}</ul>
            </section>
          ))}
          {porDia.size === 0 && <p className="rounded-lg border border-dashed border-borda-controle/50 p-6 text-texto-suave">Nada agendado neste período.</p>}
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {podeGerenciar && (
          <details className="rounded-lg border border-borda bg-superficie">
            <summary className="flex min-h-12 cursor-pointer items-center gap-2 px-4 font-semibold"><CalendarPlus aria-hidden className="size-5" /> Incluir evento na agenda</summary>
            <div className="border-t border-borda p-4">
              <FormularioEvento locais={achatarArvore(locais).map((l) => ({ id: l.id, rotulo: l.caminho }))} fornecedores={fornecedores.map((f) => ({ id: f.id, nome: f.razaoSocial }))} />
            </div>
          </details>
        )}
        <section className="rounded-lg border border-borda bg-superficie p-4">
          <h2 className="font-semibold">Ver no Google Agenda ou Outlook</h2>
          <p className="mt-1 text-sm text-texto-suave">Assine o link abaixo no seu aplicativo de calendário. Ele mostra o que está atribuído a você e se atualiza sozinho. Não compartilhe o link.</p>
          {urlIcal ? (
            <>
              <input readOnly value={urlIcal} aria-label="Link do calendário" className="mt-3 min-h-11 w-full rounded-md border border-borda-controle bg-bg-sutil px-3 text-sm" />
              {podeGerenciar && <p className="mt-2 text-sm">Para a agenda inteira da equipe, acrescente <code>&amp;todos=1</code> ao final do link.</p>}
              <p className="mt-2 text-sm">Google Agenda: Outras agendas › Do URL. Outlook: Adicionar calendário › Assinar da Web.</p>
            </>
          ) : null}
          <form action={gerarTokenAgendaAcao} className="mt-3">
            <button type="submit" className="min-h-11 rounded-md border border-primaria px-4 font-semibold text-primaria">{urlIcal ? "Gerar novo link (o antigo para de funcionar)" : "Criar meu link de calendário"}</button>
          </form>
        </section>
      </div>
    </>
  );
}
