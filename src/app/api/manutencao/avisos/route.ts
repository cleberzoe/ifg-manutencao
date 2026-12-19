import { NextResponse } from "next/server";
import { db } from "@/core/db";
import { hashIp, decidirLimite } from "@/core/limite";
import { conferirDesafio, gerarDesafio } from "@/core/captcha";
import { ipDaRequisicao, errosDoZod } from "@/core/acoes";
import { ErroValidacao } from "@/core/erros";
import { usuarioAtual } from "@/core/auth/sessao";
import { criarAviso, schemaAviso } from "@/modules/manutencao/servicos/avisos";

/** Recebe um aviso do formulário público (também usado pela fila offline). */
export async function POST(req: Request) {
  const form = await req.formData();
  // Honeypot: campo escondido que só robôs preenchem
  if (String(form.get("site") ?? "") !== "") return NextResponse.json({ erro: "Não foi possível enviar." }, { status: 400 });

  const ipHash = hashIp(await ipDaRequisicao());
  if (ipHash) {
    const recentes = await db.chamado.count({ where: { ipHash, createdAt: { gte: new Date(Date.now() - 3_600_000) } } });
    const decisao = decidirLimite(recentes);
    if (decisao === "bloquear") {
      return NextResponse.json({ erro: "Recebemos muitos avisos deste aparelho na última hora. Tente de novo mais tarde." }, { status: 429 });
    }
    if (decisao === "verificar" && !conferirDesafio(String(form.get("desafioToken") ?? ""), String(form.get("desafioResposta") ?? ""))) {
      return NextResponse.json({ verificacao: gerarDesafio() }, { status: 428 });
    }
  }

  const d = schemaAviso.safeParse({
    localId: form.get("localId") ?? undefined,
    localTexto: form.get("localTexto") ?? undefined,
    categoriaId: form.get("categoriaId") ?? undefined,
    descricao: form.get("descricao") ?? undefined,
    urgente: form.get("urgente") === "on" || form.get("urgente") === "true",
    nome: form.get("nome") ?? undefined,
    contato: form.get("contato") ?? undefined,
    origem: form.get("origem") === "QRCODE" ? "QRCODE" : "LINK",
  });
  if (!d.success) return NextResponse.json({ erros: errosDoZod(d.error) }, { status: 422 });
  const fotos = form.getAll("fotos").filter((f): f is File => f instanceof File && f.size > 0);
  const u = await usuarioAtual();
  try {
    const r = await criarAviso({ ...d.data, fotos, ipHash, solicitanteId: u?.id ?? null, idEnvio: String(form.get("idEnvio") ?? "") || null });
    return NextResponse.json(r, { status: 201 });
  } catch (e) {
    if (e instanceof ErroValidacao) return NextResponse.json({ erros: e.campos }, { status: 422 });
    console.error("[aviso]", e);
    return NextResponse.json({ erro: "Não conseguimos registrar o aviso agora. Tente de novo em alguns minutos." }, { status: 500 });
  }
}
