import { db } from "@/core/db";
import { proximoProtocolo } from "@/core/protocolo";
import { publicar } from "@/core/tempo-real";
import { proximaData } from "../recorrencia";
import { ROTULO_STATUS } from "../regras";

export const HORIZONTE_DIAS = 90;

/**
 * Gera as ordens de serviço futuras dos serviços recorrentes ativos, até o
 * horizonte (90 dias). Idempotente: não duplica ordem já gerada.
 */
export async function gerarOrdens(agora = new Date(), horizonteDias = HORIZONTE_DIAS) {
  const limite = new Date(agora.getTime() + horizonteDias * 86_400_000);
  const servicos = await db.servicoRecorrente.findMany({ where: { ativo: true, proximaEm: { lte: limite } }, include: { checklist: { orderBy: { ordem: "asc" } } } });
  let geradas = 0;
  for (const s of servicos) {
    let proxima = s.proximaEm;
    const dia = s.inicioEm.getUTCDate();
    while (proxima <= limite) {
      const existe = await db.ordemServico.findUnique({ where: { servicoId_previstaPara: { servicoId: s.id, previstaPara: proxima } } });
      if (!existe) {
        await db.$transaction(async (tx) => {
          const numero = await proximoProtocolo("OS", proxima, tx);
          await tx.ordemServico.create({
            data: {
              numero,
              servicoId: s.id,
              previstaPara: proxima,
              localIds: s.localIds,
              usuarioId: s.usuarioId,
              fornecedorId: s.fornecedorId,
              checklist: { create: s.checklist.map((c) => ({ texto: c.texto, ordem: c.ordem })) },
            },
          });
        });
        geradas++;
      }
      proxima = proximaData(proxima, s.periodicidade, s.intervalo, dia);
    }
    await db.servicoRecorrente.update({ where: { id: s.id }, data: { proximaEm: proxima } });
  }
  if (geradas) await publicar({ modulo: "manutencao", tipo: "agenda.atualizada", resumo: `${geradas} ordem(ns) de serviço gerada(s)` });
  return geradas;
}

export type TipoItemAgenda = "chamado" | "ordem" | "evento";

export interface ItemAgenda {
  id: string;
  tipo: TipoItemAgenda;
  subtipo?: string;
  titulo: string;
  inicio: Date;
  fim: Date;
  diaInteiro: boolean;
  local: string | null;
  situacao: string;
  href: string;
  responsavelId?: string | null;
}

/** Tudo o que acontece no período: chamados agendados, ordens de serviço e eventos. */
export async function itensDaAgenda(inicio: Date, fim: Date, filtro: { usuarioId?: string } = {}): Promise<ItemAgenda[]> {
  const [chamados, ordens, eventos, locais] = await Promise.all([
    db.chamado.findMany({
      where: {
        agendadoPara: { gte: inicio, lt: fim },
        status: { in: ["AGENDADO", "EM_EXECUCAO", "AGUARDANDO", "CONCLUIDO"] },
        ...(filtro.usuarioId ? { atribuicoes: { some: { ativa: true, usuarioId: filtro.usuarioId } } } : {}),
      },
      include: { categoria: { select: { nome: true } }, local: { select: { nome: true } }, atribuicoes: { where: { ativa: true }, select: { usuarioId: true } } },
    }),
    db.ordemServico.findMany({
      where: { previstaPara: { gte: inicio, lt: fim }, status: { not: "CANCELADA" }, ...(filtro.usuarioId ? { usuarioId: filtro.usuarioId } : {}) },
      include: { servico: { select: { nome: true, duracaoMin: true } } },
    }),
    filtro.usuarioId ? Promise.resolve([]) : db.eventoAgenda.findMany({ where: { inicio: { lt: fim }, fim: { gte: inicio } } }),
    db.local.findMany({ select: { id: true, nome: true } }),
  ]);
  const nomeLocal = new Map(locais.map((l) => [l.id, l.nome]));
  const itens: ItemAgenda[] = [
    ...chamados.map((c) => ({
      id: c.id,
      tipo: "chamado" as const,
      titulo: `${c.protocolo} · ${c.categoria.nome}`,
      inicio: c.agendadoPara!,
      fim: new Date(c.agendadoPara!.getTime() + 3_600_000),
      diaInteiro: false,
      local: c.local?.nome ?? c.localTexto,
      situacao: ROTULO_STATUS[c.status],
      href: `/painel/manutencao/chamados/${c.id}`,
      responsavelId: c.atribuicoes[0]?.usuarioId ?? null,
    })),
    ...ordens.map((o) => ({
      id: o.id,
      tipo: "ordem" as const,
      titulo: `${o.servico.nome} (${o.numero})`,
      inicio: o.previstaPara,
      fim: new Date(o.previstaPara.getTime() + o.servico.duracaoMin * 60_000),
      diaInteiro: false,
      local: o.localIds.map((id) => nomeLocal.get(id)).filter(Boolean).join(", ") || null,
      situacao: { PREVISTA: "Prevista", EM_EXECUCAO: "Em execução", CONCLUIDA: "Concluída", CANCELADA: "Cancelada" }[o.status],
      href: `/painel/manutencao/ordens/${o.id}`,
      responsavelId: o.usuarioId,
    })),
    ...eventos.map((e) => ({
      id: e.id,
      tipo: "evento" as const,
      subtipo: e.tipo,
      titulo: e.titulo,
      inicio: e.inicio,
      fim: e.fim,
      diaInteiro: e.diaInteiro,
      local: e.localId ? (nomeLocal.get(e.localId) ?? null) : null,
      situacao: { VISITA_TERCEIRO: "Visita de empresa", INDISPONIBILIDADE: "Espaço indisponível", OUTRO: "Evento" }[e.tipo],
      href: `/painel/manutencao/agenda/eventos/${e.id}`,
    })),
  ];
  return itens.sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
}

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
const dt = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const dataSo = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");

/** Calendário iCalendar (RFC 5545) para Google Agenda ou Outlook. */
export function gerarIcal(itens: ItemAgenda[], base: string, nome = "Agenda GEAD – IFG Senador Canedo"): string {
  const linhas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//IFG Senador Canedo//Portal GEAD//PT-BR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-CALNAME:${esc(nome)}`, "X-WR-TIMEZONE:America/Sao_Paulo"];
  const agora = dt(new Date());
  for (const i of itens) {
    linhas.push(
      "BEGIN:VEVENT",
      `UID:${i.tipo}-${i.id}@gead`,
      `DTSTAMP:${agora}`,
      i.diaInteiro ? `DTSTART;VALUE=DATE:${dataSo(i.inicio)}` : `DTSTART:${dt(i.inicio)}`,
      i.diaInteiro ? `DTEND;VALUE=DATE:${dataSo(new Date(i.fim.getTime() + 86_400_000))}` : `DTEND:${dt(i.fim)}`,
      `SUMMARY:${esc(i.titulo)}`,
      ...(i.local ? [`LOCATION:${esc(i.local)}`] : []),
      `DESCRIPTION:${esc(`${i.situacao}\n${base}${i.href}`)}`,
      `URL:${base}${i.href}`,
      "END:VEVENT",
    );
  }
  linhas.push("END:VCALENDAR");
  // Dobra linhas longas (75 octetos)
  return linhas.map((l) => (l.length > 74 ? l.match(/.{1,74}/g)!.join("\r\n ") : l)).join("\r\n") + "\r\n";
}
