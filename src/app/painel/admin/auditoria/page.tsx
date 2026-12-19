import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { TituloPagina } from "@/ui/components/titulo";
import { formatarDataHora } from "@/core/util";

export const metadata = { title: "Auditoria" };

export default async function Auditoria({ searchParams }: PageProps<"/painel/admin/auditoria">) {
  await exigirPermissao("core.auditoria.ver");
  const sp = await searchParams;
  const entidade = typeof sp.entidade === "string" && sp.entidade ? sp.entidade : undefined;
  const logs = await db.logAuditoria.findMany({ where: { entidade }, orderBy: { createdAt: "desc" }, take: 200 });
  const ids = [...new Set(logs.map((l) => l.usuarioId).filter((x): x is string => !!x))];
  const nomes = new Map((await db.usuario.findMany({ where: { id: { in: ids } }, select: { id: true, nome: true } })).map((u) => [u.id, u.nome]));
  return (
    <>
      <TituloPagina titulo="Auditoria" descricao="Quem fez o quê e quando. Mostra os 200 registros mais recentes." />
      <div className="overflow-x-auto rounded-lg border border-borda bg-superficie">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Registros de auditoria</caption>
          <thead className="border-b border-borda bg-bg-sutil">
            <tr>
              <th scope="col" className="px-4 py-3">Quando</th>
              <th scope="col" className="px-4 py-3">Quem</th>
              <th scope="col" className="px-4 py-3">Ação</th>
              <th scope="col" className="px-4 py-3">Onde</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id} className="border-b border-borda last:border-0">
                <td className="px-4 py-2 whitespace-nowrap tabular-nums">{formatarDataHora(l.createdAt)}</td>
                <td className="px-4 py-2">{l.usuarioId ? (nomes.get(l.usuarioId) ?? "–") : "Público"}</td>
                <td className="px-4 py-2">{l.acao}</td>
                <td className="px-4 py-2">{l.entidade}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
