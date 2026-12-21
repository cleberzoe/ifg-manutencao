import Link from "next/link";
import { Plus, Upload, Users } from "lucide-react";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { BotaoLink } from "@/ui/components/botao";
import { TituloPagina } from "@/ui/components/titulo";
import { EstadoVazio } from "@/ui/components/vazio";
import { formatarData } from "@/core/util";

export const metadata = { title: "Pessoas e papéis" };

export default async function Pessoas({ searchParams }: PageProps<"/painel/admin/pessoas">) {
  await exigirPermissao("core.usuario.gerenciar");
  const sp = await searchParams;
  const busca = typeof sp.q === "string" ? sp.q.trim() : "";
  const servidores = await db.servidor.findMany({
    where: busca ? { OR: [{ nome: { contains: busca, mode: "insensitive" } }, { siape: { contains: busca } }, { email: { contains: busca, mode: "insensitive" } }] } : undefined,
    include: { setor: true, usuario: { include: { papeis: { include: { papel: true } } } } },
    orderBy: { nome: "asc" },
    take: 300,
  });
  return (
    <>
      <TituloPagina
        titulo="Pessoas e papéis"
        descricao="Servidores que usam o sistema e o que cada um pode fazer."
        acoes={
          <>
            <BotaoLink href="/painel/admin/pessoas/importar" variante="secundario">
              <Upload aria-hidden className="size-5" /> Importar CSV
            </BotaoLink>
            <BotaoLink href="/painel/admin/pessoas/novo">
              <Plus aria-hidden className="size-5" /> Cadastrar pessoa
            </BotaoLink>
          </>
        }
      />
      <form role="search" className="mb-4 flex max-w-md gap-2">
        <label htmlFor="q" className="sr-only">Buscar por nome, SIAPE ou e-mail</label>
        <input id="q" name="q" defaultValue={busca} placeholder="Buscar por nome, SIAPE ou e-mail" className="min-h-11 flex-1 rounded-md border border-borda-controle bg-superficie px-3" />
        <button type="submit" className="min-h-11 rounded-md border border-primaria px-4 font-semibold text-primaria">Buscar</button>
      </form>
      {servidores.length === 0 ? (
        <EstadoVazio icone={Users} titulo={busca ? "Ninguém encontrado" : "Ninguém cadastrado ainda"} acao={<BotaoLink href="/painel/admin/pessoas/novo">Cadastrar pessoa</BotaoLink>}>
          {busca ? "Tente outro nome ou SIAPE." : "Cadastre os servidores que vão usar o sistema e defina os papéis de cada um."}
        </EstadoVazio>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-borda bg-superficie">
          <table className="w-full text-left">
            <caption className="sr-only">Servidores cadastrados</caption>
            <thead className="border-b border-borda bg-bg-sutil text-sm">
              <tr>
                <th scope="col" className="px-4 py-3">Nome</th>
                <th scope="col" className="px-4 py-3">Setor</th>
                <th scope="col" className="px-4 py-3">Papéis</th>
                <th scope="col" className="px-4 py-3">Último acesso</th>
              </tr>
            </thead>
            <tbody>
              {servidores.map((s) => (
                <tr key={s.id} className="border-b border-borda last:border-0">
                  <td className="px-4 py-2">
                    <Link href={`/painel/admin/pessoas/${s.id}`} className="font-semibold">{s.nome}</Link>
                    <span className="block text-sm text-texto-suave">
                      {s.siape ? `SIAPE ${s.siape}` : "Sem SIAPE"}
                      {!s.ativo && " · desativado"}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-sm">{s.setor?.sigla ?? "–"}</td>
                  <td className="px-4 py-2 text-sm">
                    {!s.usuario ? <span className="text-texto-suave">Sem acesso</span> : s.usuario.papeis.map((p) => p.papel.nome).join(", ") || "Servidor"}
                  </td>
                  <td className="px-4 py-2 text-sm">{s.usuario?.ultimoAcessoEm ? formatarData(s.usuario.ultimoAcessoEm) : "Nunca"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
