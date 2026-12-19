import { NextResponse } from "next/server";
import { avisosParecidos } from "@/modules/manutencao/servicos/avisos";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const localId = u.searchParams.get("local");
  const categoriaId = u.searchParams.get("categoria");
  if (!localId || !categoriaId) return NextResponse.json([]);
  const lista = await avisosParecidos(localId, categoriaId);
  return NextResponse.json(
    lista.map((c) => ({ id: c.id, protocolo: c.protocolo, descricao: c.descricao?.slice(0, 140) ?? null, criadoEm: c.createdAt, reforcos: c.reforcos })),
  );
}
