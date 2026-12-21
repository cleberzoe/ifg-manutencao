import { db } from "@/core/db";
import { usuarioAtual } from "@/core/auth/sessao";
import { acessoContrato } from "@/modules/contratos/fiscalizacao/acesso";
import { lerAnexo } from "@/modules/contratos/fiscalizacao/documentos/servico";
import { CSS_DOCUMENTO, htmlDoDocumento } from "@/modules/contratos/fiscalizacao/documentos/html";

/**
 * Página só com o documento, para imprimir ou salvar em PDF pelo navegador
 * (o diálogo de impressão abre sozinho). Mesmo controle de acesso da fiscalização.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/contratos/documentos/[id]/imprimir">) {
  const { id } = await ctx.params;
  const u = await usuarioAtual();
  if (!u) return new Response("Entre no sistema para ver este documento.", { status: 401 });
  const d = await db.documentoGerado.findUnique({ where: { id }, include: { tipoDocumento: true, fiscalizacao: { select: { contratoId: true, competencia: true } } } });
  if (!d?.arquivoId) return new Response("Não encontrado", { status: 404 });
  if (!(await acessoContrato(d.fiscalizacao.contratoId, u)).ver) return new Response("Sem acesso", { status: 403 });
  const corpo = await htmlDoDocumento(await lerAnexo(d.arquivoId));
  const titulo = `${d.tipoDocumento.nome} – ${d.fiscalizacao.competencia}`.replace(/[<>&"]/g, "");
  const pagina = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>${titulo}</title>
<style>@page { size: A4; margin: 2cm 2cm 2cm 3cm; } body { margin: 0; } main { max-width: 17cm; margin: 1cm auto; } @media print { main { margin: 0; max-width: none; } }${CSS_DOCUMENTO}</style>
</head><body><main class="documento">${corpo}</main><script>window.addEventListener("load", () => window.print());</script></body></html>`;
  return new Response(pagina, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
