import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { cn } from "@/core/util";
import { TituloPagina } from "@/ui/components/titulo";
import { P } from "@/modules/contratos/permissoes";
import { ROTULO_TIPO } from "@/modules/contratos/rotulos";
import { CAMPOS, marcadoresDesconhecidos } from "@/modules/contratos/fiscalizacao/documentos/campos";
import { garantirTiposSistema } from "@/modules/contratos/fiscalizacao/documentos/servico";
import { FormularioModelo, FormularioTipo } from "./formularios";

export const metadata = { title: "Modelos de documentos" };

const escopoTexto = (m: { escopo: string; tipoContrato: keyof typeof ROTULO_TIPO | null; contrato: { numero: string } | null }) =>
  m.escopo === "CONTRATO" ? `Contrato ${m.contrato?.numero}` : m.escopo === "TIPO_CONTRATO" && m.tipoContrato ? ROTULO_TIPO[m.tipoContrato] : "Todos os contratos";

export default async function Modelos() {
  await exigirPermissao(P.modeloGerenciar);
  await garantirTiposSistema();
  const [tipos, contratos] = await Promise.all([
    db.tipoDocumento.findMany({
      orderBy: [{ sistema: "desc" }, { nome: "asc" }],
      include: {
        modelos: {
          orderBy: [{ ativo: "desc" }, { escopo: "asc" }, { nome: "asc" }],
          include: { contrato: { select: { numero: true } }, versoes: { orderBy: { numero: "desc" }, take: 1, select: { numero: true, marcadores: true } } },
        },
      },
    }),
    db.contrato.findMany({ orderBy: { numero: "asc" }, select: { id: true, numero: true, objeto: true } }),
  ]);

  return (
    <>
      <TituloPagina
        titulo="Modelos de documentos"
        descricao="Modelos em Word usados para gerar a Lista de Verificação, os termos de recebimento e o relatório. Vale o modelo mais específico: do contrato, depois do tipo de contrato, depois o geral."
      />
      <div className="flex flex-col gap-6">
        {tipos.map((t) => (
          <section key={t.id} aria-labelledby={`tipo-${t.id}`} className="rounded-xl border border-borda bg-superficie p-5 sm:p-6">
            <h2 id={`tipo-${t.id}`} className="text-lg font-semibold tracking-tight">
              {t.nome}
            </h2>
            {t.descricao && <p className="mt-1 text-sm text-texto-suave">{t.descricao}</p>}
            {t.modelos.length === 0 ? (
              <p className="mt-3 text-texto-suave">Nenhum modelo enviado.</p>
            ) : (
              <ul className="mt-3 divide-y divide-borda">
                {t.modelos.map((m) => {
                  const v = m.versoes[0];
                  const desconhecidos = v ? marcadoresDesconhecidos(v.marcadores) : [];
                  return (
                    <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div>
                        <Link href={`/painel/contratos/modelos/${m.id}`} className="font-medium">
                          {m.nome}
                        </Link>
                        <span className="block text-sm text-texto-suave">
                          {escopoTexto(m)}. Versão {v?.numero ?? "–"}, {v?.marcadores.length ?? 0} marcadores.
                          {desconhecidos.length > 0 && <span className="font-medium text-alerta"> {desconhecidos.length} desconhecido(s).</span>}
                        </span>
                      </div>
                      <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", m.ativo ? "bg-sucesso-sutil text-sucesso" : "bg-bg-sutil text-texto-suave")}>
                        {m.ativo ? "Em uso" : "Desativado"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ))}

        <section aria-labelledby="novo-modelo" className="@container rounded-xl border border-borda bg-superficie p-5 sm:p-6">
          <h2 id="novo-modelo" className="mb-4 text-lg font-semibold tracking-tight">
            Enviar modelo
          </h2>
          <FormularioModelo
            tipos={tipos.filter((t) => t.ativo).map((t) => ({ valor: t.id, rotulo: t.nome }))}
            tiposContrato={Object.entries(ROTULO_TIPO).map(([valor, rotulo]) => ({ valor, rotulo }))}
            contratos={contratos.map((c) => ({ valor: c.id, rotulo: `${c.numero} – ${c.objeto.slice(0, 60)}` }))}
          />
        </section>

        <details className="group @container rounded-xl border border-borda bg-superficie">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-5 py-3 font-semibold">
            Criar outro tipo de documento
            <ChevronDown aria-hidden className="ml-auto size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
          </summary>
          <div className="border-t border-borda p-5">
            <FormularioTipo />
          </div>
        </details>

        <section aria-labelledby="campos" className="rounded-xl border border-borda bg-superficie p-5 sm:p-6">
          <h2 id="campos" className="text-lg font-semibold tracking-tight">
            Campos que os modelos podem usar
          </h2>
          <p className="mt-1 text-sm text-texto-suave">
            Escreva o marcador entre chaves duplas no Word, por exemplo <code>{"{{contrato_numero}}"}</code>. Listas, como as notas, usam{" "}
            <code>{"{{#notas}} … {{/notas}}"}</code> numa linha de tabela.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Campos disponíveis</caption>
              <thead className="text-left text-texto-suave">
                <tr>
                  <th scope="col" className="py-2 pr-3 font-medium">
                    Marcador
                  </th>
                  <th scope="col" className="py-2 pr-3 font-medium">
                    O que é
                  </th>
                  <th scope="col" className="py-2 font-medium">
                    Exemplo
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borda">
                {CAMPOS.flatMap((c) => [
                  <tr key={c.chave}>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      <code>{c.lista ? `{{#${c.chave}}}…{{/${c.chave}}}` : `{{${c.chave}}}`}</code>
                    </td>
                    <td className="py-2 pr-3">{c.descricao}</td>
                    <td className="py-2 text-texto-suave">{c.exemplo}</td>
                  </tr>,
                  ...(c.lista ?? []).map((l) => (
                    <tr key={`${c.chave}.${l.chave}`}>
                      <td className="py-2 pr-3 pl-4 whitespace-nowrap">
                        <code>{`{{${l.chave}}}`}</code>
                      </td>
                      <td className="py-2 pr-3">
                        {l.descricao} <span className="text-texto-suave">(dentro de {c.chave})</span>
                      </td>
                      <td className="py-2 text-texto-suave">{l.exemplo}</td>
                    </tr>
                  )),
                ])}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
