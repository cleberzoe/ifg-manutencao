import { exigirPermissao } from "@/core/auth/sessao";
import { db } from "@/core/db";
import { TituloPagina } from "@/ui/components/titulo";
import { Aviso } from "@/ui/components/aviso";
import { P } from "@/modules/contratos/permissoes";
import { formatarDia, paraInput } from "@/modules/contratos/datas";
import { ORIGENS } from "@/modules/contratos/fiscalizacao/guia/origens";
import { guiaVigente, seedGuia } from "@/modules/contratos/fiscalizacao/guia/servico";
import { EditorGuia } from "./editor";

export const metadata = { title: "Guia do Contratos.gov.br" };

const fmtHora = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

export default async function PaginaEditorGuia() {
  await exigirPermissao(P.modeloGerenciar);
  let g = await guiaVigente();
  if (!g) {
    await seedGuia(db);
    g = await guiaVigente();
  }
  const versoes = await db.guiaContratosGov.findMany({ orderBy: { versao: "desc" }, take: 20, select: { id: true, versao: true, conferidoEm: true, observacao: true, createdAt: true } });
  return (
    <>
      <TituloPagina
        titulo="Guia do Contratos.gov.br"
        descricao="Abas, campos e textos do guia de lançamento do Instrumento de cobrança. Quando o Contratos.gov.br mudar, ajuste aqui: cada gravação cria uma versão nova, que já vale para todas as notas."
      />
      {g && (
        <div className="flex flex-col gap-6">
          <Aviso tipo="info">
            Versão {g.versao}, conferida em {formatarDia(g.conferidoEm)}. O valor de cada campo vem do sistema (escolha em “Valor mostrado”); os nomes, a ordem e os
            textos são livres.
          </Aviso>
          <section aria-label="Editar o guia" className="@container rounded-xl border border-borda bg-superficie p-5 sm:p-6">
            <EditorGuia
              origens={Object.entries(ORIGENS).map(([valor, o]) => ({ valor, rotulo: o.descricao }))}
              inicial={{
                conferidoEm: paraInput(g.conferidoEm),
                linkManual: g.linkManual,
                acesso: g.acesso,
                caminhoEmpenho: g.caminhoEmpenho,
                alertas: g.alertas.join("\n"),
                abas: g.abas,
                campos: g.campos.map((c) => ({ aba: c.aba, rotulo: c.rotulo, origem: c.origem, ajuda: c.ajuda ?? "" })),
              }}
            />
          </section>
          <section aria-labelledby="versoes" className="rounded-xl border border-borda bg-superficie p-5 sm:p-6">
            <h2 id="versoes" className="text-lg font-semibold tracking-tight">
              Versões
            </h2>
            <ol className="mt-3 flex flex-col gap-2 text-sm">
              {versoes.map((v) => (
                <li key={v.id} className="flex flex-wrap justify-between gap-2">
                  <span>
                    Versão {v.versao}, conferida em {formatarDia(v.conferidoEm)}
                    {v.observacao && `: ${v.observacao}`}
                  </span>
                  <time dateTime={v.createdAt.toISOString()} className="tabular-nums text-texto-suave">
                    {fmtHora.format(v.createdAt)}
                  </time>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </>
  );
}
