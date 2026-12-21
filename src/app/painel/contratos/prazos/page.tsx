import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { TituloPagina } from "@/ui/components/titulo";
import { EstadoVazio } from "@/ui/components/vazio";
import { cn } from "@/core/util";
import { P } from "@/modules/contratos/permissoes";
import { ROTULO_MARCO } from "@/modules/contratos/rotulos";
import { hoje, somarDiasCal } from "@/modules/contratos/datas";
import { ondeSouResponsavel } from "@/modules/contratos/servico";
import { SeloPrazo, VERBO_VIGENCIA } from "@/modules/contratos/ui/prazo";

export const metadata = { title: "Prazos dos contratos" };

const JANELAS = [60, 120, 180, 365] as const;

interface Linha {
  chave: string;
  data: Date;
  contratoId: string;
  numero: string;
  empresa: string | null;
  oque: string;
  vigencia: boolean;
}

export default async function Prazos({ searchParams }: PageProps<"/painel/contratos/prazos">) {
  const u = await exigirPermissao(P.ver);
  const sp = await searchParams;
  const janela = JANELAS.find((j) => String(j) === sp.dias) ?? 120;
  const meus = sp.meus === "1";
  const limite = somarDiasCal(hoje(), janela);
  const filtroContrato = { situacao: "VIGENTE" as const, ...(meus ? ondeSouResponsavel(u.id) : {}) };
  const empresa = { fornecedor: { select: { razaoSocial: true, nomeFantasia: true } } };

  const [vencendo, marcos] = await Promise.all([
    db.contrato.findMany({ where: { ...filtroContrato, vigenciaFim: { lte: limite } }, include: empresa }),
    db.contratoMarco.findMany({
      where: { situacao: { in: ["PREVISTO", "EM_ANDAMENTO"] }, dataPrevista: { lte: limite }, contrato: filtroContrato },
      include: { contrato: { select: { id: true, numero: true, ...empresa } } },
    }),
  ]);
  const nome = (f: { razaoSocial: string; nomeFantasia: string | null } | null) => (f ? (f.nomeFantasia ?? f.razaoSocial) : null);
  const linhas: Linha[] = [
    ...vencendo.map((c) => ({ chave: `v-${c.id}`, data: c.vigenciaFim, contratoId: c.id, numero: c.numero, empresa: nome(c.fornecedor), oque: "Fim da vigência", vigencia: true })),
    ...marcos.map((m) => ({
      chave: m.id,
      data: m.dataPrevista,
      contratoId: m.contrato.id,
      numero: m.contrato.numero,
      empresa: nome(m.contrato.fornecedor),
      oque: m.titulo ?? ROTULO_MARCO[m.tipo],
      vigencia: false,
    })),
  ].sort((a, b) => a.data.getTime() - b.data.getTime());

  const link = (d: number, m: boolean) => `?dias=${d}${m ? "&meus=1" : ""}`;
  const pilula = (ativo: boolean) =>
    cn(
      "inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-medium no-underline",
      ativo ? "border-primaria bg-primaria text-primaria-texto" : "border-borda bg-superficie text-texto hover:bg-bg-sutil",
    );

  return (
    <>
      <TituloPagina titulo="Prazos dos contratos" descricao="Fim de vigência, prorrogações, repactuações e reajustes, do mais próximo ao mais distante." />
      <div className="mb-5 flex flex-wrap gap-x-6 gap-y-3">
        <nav aria-label="Período" className="flex flex-wrap gap-2">
          {JANELAS.map((d) => (
            <Link key={d} href={link(d, meus)} aria-current={d === janela ? "page" : undefined} className={pilula(d === janela)}>
              {d === 365 ? "1 ano" : `${d} dias`}
            </Link>
          ))}
        </nav>
        <nav aria-label="Contratos" className="flex flex-wrap gap-2">
          <Link href={link(janela, false)} aria-current={!meus ? "page" : undefined} className={pilula(!meus)}>
            Todos
          </Link>
          <Link href={link(janela, true)} aria-current={meus ? "page" : undefined} className={pilula(meus)}>
            Em que atuo
          </Link>
        </nav>
      </div>
      {linhas.length === 0 ? (
        <EstadoVazio icone={CalendarClock} titulo={`Nenhum prazo nos próximos ${janela} dias`}>
          Escolha um período maior para ver o que vem depois.
        </EstadoVazio>
      ) : (
        <ol className="divide-y divide-borda rounded-xl border border-borda bg-superficie">
          {linhas.map((l) => (
            <li key={l.chave} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="font-medium">{l.oque}</p>
                <p className="text-sm text-texto-suave">
                  <Link href={`/painel/contratos/${l.contratoId}`} className="font-medium tabular-nums underline">
                    Contrato {l.numero}
                  </Link>
                  {l.empresa && <> · {l.empresa}</>}
                </p>
              </div>
              <SeloPrazo data={l.data} verbo={l.vigencia ? VERBO_VIGENCIA : undefined} className="text-sm" />
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
