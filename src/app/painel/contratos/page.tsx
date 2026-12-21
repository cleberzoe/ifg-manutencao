import Link from "next/link";
import { Handshake, Plus } from "lucide-react";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { BotaoLink } from "@/ui/components/botao";
import { TituloPagina } from "@/ui/components/titulo";
import { EstadoVazio } from "@/ui/components/vazio";
import { cn } from "@/core/util";
import type { Prisma } from "@/generated/prisma/client";
import { P } from "@/modules/contratos/permissoes";
import { ROTULO_MARCO, ROTULO_SITUACAO, ROTULO_TIPO_CURTO } from "@/modules/contratos/rotulos";
import { formatarDia, formatarMoeda } from "@/modules/contratos/datas";
import { incluirResumo, ondeSouResponsavel } from "@/modules/contratos/servico";
import { SeloPrazo, VERBO_VIGENCIA } from "@/modules/contratos/ui/prazo";

export const metadata = { title: "Contratos" };

const ABAS = [
  { id: "vigentes", rotulo: "Vigentes" },
  { id: "meus", rotulo: "Em que atuo" },
  { id: "encerrados", rotulo: "Encerrados" },
  { id: "todos", rotulo: "Todos" },
] as const;

export default async function Contratos({ searchParams }: PageProps<"/painel/contratos">) {
  const u = await exigirPermissao(P.ver);
  const sp = await searchParams;
  const aba = ABAS.find((a) => a.id === sp.aba)?.id ?? (sp.meus ? "meus" : "vigentes");
  const busca = typeof sp.q === "string" ? sp.q.trim() : "";
  const where: Prisma.ContratoWhereInput = {
    ...(aba === "vigentes" ? { situacao: { in: ["VIGENTE", "SUSPENSO"] } } : {}),
    ...(aba === "encerrados" ? { situacao: { in: ["ENCERRADO", "RESCINDIDO"] } } : {}),
    ...(aba === "meus" ? ondeSouResponsavel(u.id) : {}),
    ...(busca
      ? {
          OR: [
            { numero: { contains: busca, mode: "insensitive" } },
            { objeto: { contains: busca, mode: "insensitive" } },
            { processo: { contains: busca, mode: "insensitive" } },
            { fornecedor: { razaoSocial: { contains: busca, mode: "insensitive" } } },
            { fornecedor: { nomeFantasia: { contains: busca, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const contratos = await db.contrato.findMany({ where, orderBy: [{ vigenciaFim: "asc" }], include: incluirResumo });
  const podeGerenciar = u.pode(P.gerenciar);

  return (
    <>
      <TituloPagina
        titulo="Contratos"
        descricao="Vigências, prazos de prorrogação e repactuação, gestores e fiscais."
        acoes={
          podeGerenciar && (
            <BotaoLink href="/painel/contratos/novo">
              <Plus aria-hidden className="size-5" /> Novo contrato
            </BotaoLink>
          )
        }
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filtrar contratos" className="flex flex-wrap gap-2">
          {ABAS.map((a) => (
            <Link
              key={a.id}
              href={`?aba=${a.id}${busca ? `&q=${encodeURIComponent(busca)}` : ""}`}
              aria-current={aba === a.id ? "page" : undefined}
              className={cn(
                "inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-medium no-underline",
                aba === a.id ? "border-primaria bg-primaria text-primaria-texto" : "border-borda bg-superficie text-texto hover:bg-bg-sutil",
              )}
            >
              {a.rotulo}
            </Link>
          ))}
        </nav>
        <form className="flex gap-2" role="search">
          <input type="hidden" name="aba" value={aba} />
          <label htmlFor="q" className="sr-only">
            Buscar contrato
          </label>
          <input
            id="q"
            name="q"
            defaultValue={busca}
            placeholder="Número, objeto, empresa ou processo"
            className="min-h-10 w-72 max-w-full rounded-md border border-borda-controle bg-superficie px-3 text-[0.9375rem]"
          />
          <button type="submit" className="min-h-10 rounded-md border border-borda-controle/60 bg-superficie px-4 text-sm font-medium hover:bg-bg-sutil">
            Buscar
          </button>
        </form>
      </div>

      {contratos.length === 0 ? (
        <EstadoVazio
          icone={Handshake}
          titulo={busca ? "Nenhum contrato encontrado" : aba === "meus" ? "Você não está designado em nenhum contrato" : "Nenhum contrato aqui"}
          acao={podeGerenciar && !busca && aba === "vigentes" ? <BotaoLink href="/painel/contratos/novo">Cadastrar o primeiro contrato</BotaoLink> : undefined}
        >
          {busca ? "Confira o termo buscado ou procure em Todos." : "Cadastre os contratos com vigência, gestores e fiscais para receber os avisos de prazo."}
        </EstadoVazio>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-borda bg-superficie">
          <table className="w-full text-left text-[0.9375rem]">
            <caption className="sr-only">Contratos, ordenados pelo fim da vigência</caption>
            <thead className="border-b border-borda text-sm text-texto-suave">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Contrato</th>
                <th scope="col" className="px-4 py-3 font-medium">Empresa</th>
                <th scope="col" className="px-4 py-3 font-medium">Fim da vigência</th>
                <th scope="col" className="px-4 py-3 font-medium">Próximo prazo</th>
                <th scope="col" className="px-4 py-3 font-medium">Valor mensal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borda">
              {contratos.map((c) => {
                const prox = c.marcos[0];
                const gestor = c.responsaveis.find((r) => r.funcao === "GESTOR" && !r.substituto);
                return (
                  <tr key={c.id} className="align-top">
                    <td className="px-4 py-3">
                      <Link href={`/painel/contratos/${c.id}`} className="font-semibold tabular-nums">
                        {c.numero}
                      </Link>
                      {c.situacao !== "VIGENTE" && <span className="ml-2 text-sm text-texto-suave">({ROTULO_SITUACAO[c.situacao].toLowerCase()})</span>}
                      <p className="line-clamp-2 max-w-md text-sm">{c.objeto}</p>
                      <p className="text-xs text-texto-suave">
                        {ROTULO_TIPO_CURTO[c.tipo]}
                        {gestor && <> · Gestão: {gestor.servidor.nome}</>}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-sm">{c.fornecedor ? (c.fornecedor.nomeFantasia ?? c.fornecedor.razaoSocial) : <span className="text-texto-suave">–</span>}</td>
                    <td className="px-4 py-3 text-sm">
                      {c.situacao === "VIGENTE" ? <SeloPrazo data={c.vigenciaFim} verbo={VERBO_VIGENCIA} /> : <span className="tabular-nums">{formatarDia(c.vigenciaFim)}</span>}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {prox && c.situacao === "VIGENTE" ? (
                        <>
                          <span className="block font-medium">{prox.titulo ?? ROTULO_MARCO[prox.tipo]}</span>
                          <SeloPrazo data={prox.dataPrevista} />
                        </>
                      ) : (
                        <span className="text-texto-suave">–</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm whitespace-nowrap tabular-nums">{formatarMoeda(c.valorMensal)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
