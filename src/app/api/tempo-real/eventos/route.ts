import { db } from "@/core/db";
import { usuarioAtual } from "@/core/auth/sessao";
import type { EventoTempoReal } from "@/core/tempo-real";

export const dynamic = "force-dynamic";

/**
 * Tempo real por consulta: ?desde=<último id visto>. Sem "desde", devolve só o último id,
 * para o navegador começar a partir de agora.
 */
export async function GET(req: Request) {
  const u = await usuarioAtual();
  if (!u) return Response.json({ erro: "Faça login" }, { status: 401 });
  const desde = new URL(req.url).searchParams.get("desde");
  const semCache = { "Cache-Control": "no-store" };
  if (!desde || !/^\d+$/.test(desde)) {
    const ultimo = await db.eventoTempoReal.findFirst({ orderBy: { id: "desc" }, select: { id: true } });
    return Response.json({ ultimo: String(ultimo?.id ?? 0), eventos: [] }, { headers: semCache });
  }
  const lista = await db.eventoTempoReal.findMany({
    where: { id: { gt: BigInt(desde) }, modulo: { in: u.modulosAtivos } },
    orderBy: { id: "asc" },
    take: 50,
  });
  const ultimo = lista.length ? String(lista[lista.length - 1]!.id) : desde;
  return Response.json({ ultimo, eventos: lista.map((e) => e.dados as unknown as EventoTempoReal) }, { headers: semCache });
}
