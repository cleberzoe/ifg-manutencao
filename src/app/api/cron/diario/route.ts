import { sincronizarPapeis } from "@/core/modules/registro";
import { limparEventosAntigos } from "@/core/tempo-real";
import { gerarOrdens } from "@/modules/manutencao/servicos/agenda";
import { avisarPrazosContratos } from "@/modules/contratos/servicos/alertas";
import { modulosAtivos } from "@/core/modules/registro";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Tarefa diária (Vercel Cron, ver vercel.json): sincroniza papéis, gera as ordens de serviço
 * preventivas dos próximos 90 dias, avisa os prazos dos contratos e apaga eventos antigos de tempo real.
 * A Vercel envia "Authorization: Bearer <CRON_SECRET>".
 */
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || req.headers.get("authorization") !== `Bearer ${segredo}`) return new Response("Sem acesso", { status: 401 });
  await sincronizarPapeis();
  const ordens = await gerarOrdens();
  const avisosContratos = (await modulosAtivos()).includes("contratos") ? await avisarPrazosContratos() : 0;
  await limparEventosAntigos();
  return Response.json({ ok: true, ordens, avisosContratos });
}
