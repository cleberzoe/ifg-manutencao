import { db } from "@/core/db";
import type { CartaoPainel } from "@/core/modules/types";
import { P } from "../permissoes";
import { hoje, somarDiasCal } from "../datas";
import { ondeSouResponsavel } from "../servico";
import { pendenciasDoServidor } from "../fiscalizacao/pendencias";

export async function cartoesContratos({ usuarioId, temPermissao }: { usuarioId: string; temPermissao: (p: string) => boolean }): Promise<CartaoPainel[]> {
  if (!temPermissao(P.ver)) return [];
  const dia = hoje();
  const vigentes = { situacao: "VIGENTE" as const };
  const [total, vencendo, prazos, meus] = await Promise.all([
    db.contrato.count({ where: vigentes }),
    db.contrato.count({ where: { ...vigentes, vigenciaFim: { lte: somarDiasCal(dia, 120) } } }),
    db.contratoMarco.count({
      where: { situacao: { in: ["PREVISTO", "EM_ANDAMENTO"] }, dataPrevista: { lte: somarDiasCal(dia, 60) }, contrato: vigentes },
    }),
    db.contrato.count({ where: { ...vigentes, ...ondeSouResponsavel(usuarioId) } }),
  ]);
  const c: CartaoPainel[] = [
    { titulo: "Contratos vigentes", valor: String(total), href: "/painel/contratos" },
    {
      titulo: "Vigência termina em até 120 dias",
      valor: String(vencendo),
      href: "/painel/contratos/prazos",
      destaque: vencendo ? "alerta" : "normal",
    },
    { titulo: "Prazos nos próximos 60 dias", valor: String(prazos), descricao: "Prorrogações, repactuações e reajustes", href: "/painel/contratos/prazos" },
  ];
  if (meus) c.push({ titulo: "Contratos em que você atua", valor: String(meus), href: "/painel/contratos?meus=1" });
  if (meus && temPermissao(P.fiscalizacaoVer)) {
    const u = await db.usuario.findUnique({ where: { id: usuarioId }, select: { servidorId: true } });
    const p = await pendenciasDoServidor(u?.servidorId ?? null);
    c.push({
      titulo: "Suas pendências de fiscalização",
      valor: String(p.length),
      descricao: "Notas, listas, termos e lançamentos",
      href: "/painel/contratos/pendencias",
      destaque: p.length ? "alerta" : "normal",
    });
  }
  return c;
}
