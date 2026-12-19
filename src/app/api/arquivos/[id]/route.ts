import { db } from "@/core/db";
import { armazenamento } from "@/core/arquivos/armazenamento";
import { usuarioAtual } from "@/core/auth/sessao";

/** Serve um anexo. Anexos não públicos só para usuários com acesso ao módulo de origem. */
export async function GET(_req: Request, ctx: RouteContext<"/api/arquivos/[id]">) {
  const { id } = await ctx.params;
  const a = await db.anexo.findUnique({ where: { id } });
  if (!a) return new Response("Não encontrado", { status: 404 });
  if (!a.publico) {
    const u = await usuarioAtual();
    const modulo = a.entidade?.split(".")[0] ?? "core";
    const pode = u && (modulo === "manutencao" ? u.pode("manutencao.chamado.ver") || u.pode("manutencao.material.solicitar") : true);
    if (!pode) return new Response("Sem acesso", { status: 403 });
  }
  const dados = await armazenamento().ler(a.chave);
  if (!dados) return new Response("Arquivo indisponível", { status: 404 });
  return new Response(new Uint8Array(dados), {
    headers: { "Content-Type": a.mime, "Cache-Control": a.publico ? "public, max-age=86400" : "private, max-age=3600", "X-Content-Type-Options": "nosniff" },
  });
}
