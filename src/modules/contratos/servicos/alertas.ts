import { db } from "@/core/db";
import { notificar } from "@/core/notificacoes";
import { descreverPrazo, diasEntre, formatarDia, hoje } from "../datas";
import { diaDeAvisar } from "../regras";
import { ROTULO_MARCO } from "../rotulos";

/**
 * Tarefa diária: avisa gestores e fiscais (que têm conta no sistema) 120, 90, 60, 30, 15 e 7 dias
 * antes do fim da vigência e de cada prazo do contrato, e no próprio dia.
 */
export async function avisarPrazosContratos(agora = new Date()) {
  const dia = hoje(agora);
  const contratos = await db.contrato.findMany({
    where: { situacao: "VIGENTE" },
    include: {
      marcos: { where: { situacao: { in: ["PREVISTO", "EM_ANDAMENTO"] } } },
      responsaveis: { where: { ativo: true }, select: { servidor: { select: { usuario: { select: { id: true, ativo: true } } } } } },
    },
  });
  let enviados = 0;
  // Pode rodar mais de uma vez no dia (servidor próprio, a cada 6 h): não repete o mesmo aviso
  const avisar = async (destino: string[], n: { titulo: string; corpo: string; link: string }) => {
    const ja = await db.notificacao.findFirst({ where: { titulo: n.titulo, link: n.link, createdAt: { gte: dia } }, select: { id: true } });
    if (ja) return;
    await notificar(destino, n);
    enviados++;
  };
  for (const c of contratos) {
    const destino = [...new Set(c.responsaveis.map((r) => r.servidor.usuario).filter((u) => u?.ativo).map((u) => u!.id))];
    if (!destino.length) continue;
    const link = `/painel/contratos/${c.id}`;
    const dv = diasEntre(dia, c.vigenciaFim);
    if (diaDeAvisar(dv)) {
      await avisar(destino, {
        titulo: `Contrato ${c.numero}: vigência termina ${dv === 0 ? "hoje" : `em ${dv} dias`}`,
        corpo: `Fim da vigência em ${formatarDia(c.vigenciaFim)}.`,
        link,
      });
    }
    for (const m of c.marcos) {
      const dm = diasEntre(dia, m.dataPrevista);
      if (!diaDeAvisar(dm)) continue;
      await avisar(destino, {
        titulo: `Contrato ${c.numero}: ${(m.titulo ?? ROTULO_MARCO[m.tipo]).toLowerCase()} – ${descreverPrazo(dm)}`,
        corpo: `Data prevista: ${formatarDia(m.dataPrevista)}.`,
        link,
      });
    }
  }
  return enviados;
}
