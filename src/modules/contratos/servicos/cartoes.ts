import { db } from "@/core/db";
import type { CartaoPainel } from "@/core/modules/types";
import { P } from "../permissoes";
import { hoje, somarDiasCal } from "../datas";
import { ondeSouResponsavel } from "../servico";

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
  return c;
}
