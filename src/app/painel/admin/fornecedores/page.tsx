import Link from "next/link";
import { Plus, Truck } from "lucide-react";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { formatarCnpj } from "@/core/cnpj";
import { TituloPagina } from "@/ui/components/titulo";
import { BotaoLink } from "@/ui/components/botao";
import { Aviso } from "@/ui/components/aviso";
import { EstadoVazio } from "@/ui/components/vazio";

export const metadata = { title: "Fornecedores" };

export default async function Fornecedores({ searchParams }: PageProps<"/painel/admin/fornecedores">) {
  await exigirPermissao("core.fornecedor.gerenciar");
  const sp = await searchParams;
  const lista = await db.fornecedor.findMany({ orderBy: [{ ativo: "desc" }, { razaoSocial: "asc" }] });
  return (
    <>
      <TituloPagina
        titulo="Fornecedores"
        descricao="Empresas terceirizadas que podem receber chamados. Depois serão usadas em Contratos e Atas."
        acoes={
          <BotaoLink href="/painel/admin/fornecedores/novo">
            <Plus aria-hidden className="size-5" /> Cadastrar fornecedor
          </BotaoLink>
        }
      />
      {sp.salvo && (
        <Aviso tipo="sucesso" className="mb-4">
          Fornecedor salvo.
        </Aviso>
      )}
      {lista.length === 0 ? (
        <EstadoVazio icone={Truck} titulo="Nenhum fornecedor cadastrado">
          Cadastre as empresas terceirizadas para atribuir chamados a elas.
        </EstadoVazio>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-borda bg-superficie">
          <table className="w-full text-left">
            <caption className="sr-only">Fornecedores cadastrados</caption>
            <thead className="border-b-2 border-borda text-sm">
              <tr>
                <th scope="col" className="px-4 py-3">Fornecedor</th>
                <th scope="col" className="px-4 py-3">CNPJ</th>
                <th scope="col" className="px-4 py-3">Contato</th>
                <th scope="col" className="px-4 py-3">Situação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borda">
              {lista.map((f) => (
                <tr key={f.id}>
                  <td className="px-4 py-3">
                    <Link href={`/painel/admin/fornecedores/${f.id}`} className="font-semibold">
                      {f.nomeFantasia ?? f.razaoSocial}
                    </Link>
                    {f.nomeFantasia && <span className="block text-sm text-texto-suave">{f.razaoSocial}</span>}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{formatarCnpj(f.cnpj)}</td>
                  <td className="px-4 py-3 text-sm">{[f.email, f.telefone].filter(Boolean).join(" · ") || "–"}</td>
                  <td className="px-4 py-3 text-sm">{f.ativo ? "Ativo" : "Inativo"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
