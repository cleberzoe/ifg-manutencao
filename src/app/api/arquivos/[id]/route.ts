import { db } from "@/core/db";
import { armazenamento } from "@/core/arquivos/armazenamento";
import { usuarioAtual, type UsuarioAtual } from "@/core/auth/sessao";
import { P } from "@/modules/contratos/permissoes";
import { acessoContrato } from "@/modules/contratos/fiscalizacao/acesso";

/** Serve um anexo. Anexos não públicos só para usuários com acesso ao módulo de origem. */
export async function GET(_req: Request, ctx: RouteContext<"/api/arquivos/[id]">) {
  const { id } = await ctx.params;
  const a = await db.anexo.findUnique({ where: { id } });
  if (!a) return new Response("Não encontrado", { status: 404 });
  if (!a.publico) {
    const u = await usuarioAtual();
    const modulo = a.entidade?.split(".")[0] ?? "core";
    let pode = !!u && (modulo === "manutencao" ? u.pode("manutencao.chamado.ver") || u.pode("manutencao.material.solicitar") : modulo !== "contratos");
    if (u && a.entidadeId && a.entidade?.startsWith("contratos.")) pode = await podeVerAnexoContrato(a.entidade, a.entidadeId, u);
    if (!pode) return new Response("Sem acesso", { status: 403 });
  }
  const dados = await armazenamento().ler(a.chave);
  if (!dados) return new Response("Arquivo indisponível", { status: 404 });
  return new Response(new Uint8Array(dados), {
    headers: {
      "Content-Type": a.mime,
      // PDF e imagem abrem no navegador; o resto (ex.: XML) só baixa, para nunca ser interpretado como página
      "Content-Disposition": `${/^(application\/pdf|image\/)/.test(a.mime) ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(a.nomeOriginal ?? "arquivo")}`, "Cache-Control": a.publico ? "public, max-age=86400" : "private, max-age=3600", "X-Content-Type-Options": "nosniff" },
  });
}

/** Anexos de contratos: só quem pode ver a fiscalização daquele contrato (modelos: quem vê contratos). */
async function podeVerAnexoContrato(entidade: string, entidadeId: string, u: UsuarioAtual) {
  let contratoId: string | undefined;
  if (entidade === "contratos.nota")
    contratoId = (await db.notaFiscal.findUnique({ where: { id: entidadeId }, select: { fiscalizacao: { select: { contratoId: true } } } }))?.fiscalizacao.contratoId;
  else if (entidade === "contratos.fiscalizacao" || entidade === "contratos.verificacao") contratoId = (await db.fiscalizacao.findUnique({ where: { id: entidadeId }, select: { contratoId: true } }))?.contratoId;
  else if (entidade === "contratos.documento")
    contratoId = (await db.documentoGerado.findUnique({ where: { id: entidadeId }, select: { fiscalizacao: { select: { contratoId: true } } } }))?.fiscalizacao.contratoId;
  else if (entidade === "contratos.modelo") return u.pode(P.ver) || u.pode(P.modeloGerenciar);
  return !!contratoId && (await acessoContrato(contratoId, u)).ver;
}
