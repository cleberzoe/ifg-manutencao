import { db } from "@/core/db";
import type { CartaoPainel } from "@/core/modules/types";
import { P } from "../permissoes";
import { STATUS_ABERTOS } from "../regras";
import { inicioDoDia, somarDias } from "../datas";

/** Cartões da visão geral (/painel), conforme o que a pessoa pode fazer. */
export async function cartoesManutencao({ usuarioId, temPermissao }: { usuarioId: string; temPermissao: (p: string) => boolean }): Promise<CartaoPainel[]> {
  const c: CartaoPainel[] = [];
  const agora = new Date();
  const abertos = { status: { in: STATUS_ABERTOS } };
  if (temPermissao(P.chamadoVer)) {
    const [total, vencidos, meus] = await Promise.all([
      db.chamado.count({ where: abertos }),
      db.chamado.count({ where: { ...abertos, prazoEm: { lt: agora } } }),
      db.chamado.count({ where: { ...abertos, atribuicoes: { some: { ativa: true, usuarioId } } } }),
    ]);
    c.push(
      { titulo: "Chamados abertos", valor: String(total), href: "/painel/manutencao/chamados" },
      { titulo: "Com prazo vencido", valor: String(vencidos), href: "/painel/manutencao/chamados?prazo=vencidos", destaque: vencidos ? "perigo" : "normal" },
      { titulo: "Atribuídos a você", valor: String(meus), href: "/painel/manutencao/chamados?responsavel=eu" },
    );
  }
  if (temPermissao(P.osExecutar) || temPermissao(P.agendaGerenciar)) {
    const hoje = inicioDoDia(agora);
    const ordens = await db.ordemServico.count({
      where: {
        previstaPara: { gte: hoje, lt: somarDias(hoje, 1) },
        status: { notIn: ["CONCLUIDA", "CANCELADA"] },
        ...(temPermissao(P.agendaGerenciar) ? {} : { usuarioId }),
      },
    });
    c.push({ titulo: "Serviços preventivos hoje", valor: String(ordens), href: "/painel/manutencao/agenda?v=dia" });
  }
  if (temPermissao(P.materialAprovar)) {
    const n = await db.solicitacaoMaterial.count({ where: { status: { in: ["ENVIADA", "EM_ANALISE"] } } });
    c.push({ titulo: "Materiais para analisar", valor: String(n), href: "/painel/manutencao/materiais", destaque: n ? "alerta" : "normal" });
  } else if (temPermissao(P.materialSolicitar)) {
    const n = await db.solicitacaoMaterial.count({ where: { solicitanteId: usuarioId, status: { in: ["ENVIADA", "EM_ANALISE", "APROVADA"] } } });
    if (n) c.push({ titulo: "Seus pedidos de material", valor: String(n), descricao: "Em andamento", href: "/painel/manutencao/materiais" });
  }
  if (temPermissao(P.meusAvisos) && !temPermissao(P.chamadoVer)) {
    const n = await db.chamado.count({ where: { ...abertos, solicitanteId: usuarioId } });
    c.push({ titulo: "Seus avisos em andamento", valor: String(n), href: "/painel/manutencao/meus-avisos" });
  }
  return c;
}
