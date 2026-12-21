import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { db } from "@/core/db";
import { usuarioAtual } from "@/core/auth/sessao";
import { acessoContrato } from "@/modules/contratos/fiscalizacao/acesso";
import { LIMITE_ARQUIVO_DIRETO, MIMES_ARQUIVO, PREFIXO_NOTAS, envioDiretoDisponivel } from "@/modules/contratos/fiscalizacao/servico";

/**
 * Autoriza o navegador a gravar a nota direto no Vercel Blob (privado), sem passar pelo limite de
 * 4,5 MB da função. O token só sai para quem pode editar a fiscalização, e só para a pasta das notas.
 */
export async function POST(request: Request) {
  if (!envioDiretoDisponivel()) return Response.json({ error: "Envio direto indisponível" }, { status: 404 });
  const body = (await request.json()) as HandleUploadBody;
  try {
    const r = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const u = await usuarioAtual();
        if (!u) throw new Error("Entre no sistema para enviar arquivos.");
        const f = clientPayload ? await db.fiscalizacao.findUnique({ where: { id: clientPayload }, select: { contratoId: true, status: true } }) : null;
        if (!f || f.status !== "RASCUNHO" || !(await acessoContrato(f.contratoId, u)).editar) throw new Error("Sem acesso a esta fiscalização.");
        if (!pathname.startsWith(PREFIXO_NOTAS) || pathname.includes("..")) throw new Error("Pasta inválida.");
        return { allowedContentTypes: MIMES_ARQUIVO, maximumSizeInBytes: LIMITE_ARQUIVO_DIRETO, addRandomSuffix: true };
      },
    });
    return Response.json(r);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Erro no envio" }, { status: 400 });
  }
}
