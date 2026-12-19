import { NextResponse } from "next/server";
import { hashIp } from "@/core/limite";
import { ipDaRequisicao } from "@/core/acoes";
import { ErroValidacao } from "@/core/erros";
import { reforcarAviso } from "@/modules/manutencao/servicos/avisos";

export async function POST(req: Request) {
  const { chamadoId } = (await req.json().catch(() => ({}))) as { chamadoId?: string };
  if (!chamadoId) return NextResponse.json({ erro: "Aviso não informado." }, { status: 400 });
  try {
    return NextResponse.json(await reforcarAviso(chamadoId, hashIp(await ipDaRequisicao())));
  } catch (e) {
    if (e instanceof ErroValidacao) return NextResponse.json({ erro: e.message }, { status: 422 });
    throw e;
  }
}
