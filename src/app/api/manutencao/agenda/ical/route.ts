import { db } from "@/core/db";
import { env } from "@/core/env";
import { itensDaAgenda, gerarIcal } from "@/modules/manutencao/servicos/agenda";

/** Calendário iCal da pessoa (link secreto). ?todos=1 traz a agenda inteira para gestores. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const token = sp.get("token");
  if (!token) return new Response("Link inválido", { status: 401 });
  const u = await db.usuario.findUnique({ where: { tokenAgenda: token }, include: { papeis: { include: { papel: true } } } });
  if (!u || !u.ativo) return new Response("Link inválido", { status: 401 });
  const gestor = u.papeis.some((p) => p.papel.codigo === "manutencao:gestor");
  const inicio = new Date(Date.now() - 30 * 86_400_000);
  const fim = new Date(Date.now() + 120 * 86_400_000);
  const itens = await itensDaAgenda(inicio, fim, gestor && sp.get("todos") === "1" ? {} : { usuarioId: u.id });
  return new Response(gerarIcal(itens, env().APP_URL.replace(/\/$/, "")), {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="agenda-gead.ics"', "Cache-Control": "private, max-age=300" },
  });
}
