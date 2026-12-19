/**
 * Regras de negócio do módulo de Manutenções (funções puras, testadas em
 * tests/unit/manutencao-regras.test.ts).
 */
import type { Prioridade, StatusChamado } from "@/generated/prisma/enums";
import { P } from "./permissoes";

export const STATUS: StatusChamado[] = ["RECEBIDO", "EM_TRIAGEM", "AGENDADO", "EM_EXECUCAO", "AGUARDANDO", "CONCLUIDO", "RECUSADO", "DUPLICADO"];
export const STATUS_ABERTOS: StatusChamado[] = ["RECEBIDO", "EM_TRIAGEM", "AGENDADO", "EM_EXECUCAO", "AGUARDANDO"];
export const STATUS_ENCERRADOS: StatusChamado[] = ["CONCLUIDO", "RECUSADO", "DUPLICADO"];
export const PRIORIDADES: Prioridade[] = ["BAIXA", "MEDIA", "ALTA", "URGENTE"];

/** Transições permitidas no ciclo de vida do chamado. */
export const TRANSICOES: Record<StatusChamado, StatusChamado[]> = {
  RECEBIDO: ["EM_TRIAGEM", "AGENDADO", "EM_EXECUCAO", "CONCLUIDO", "RECUSADO", "DUPLICADO"],
  EM_TRIAGEM: ["AGENDADO", "EM_EXECUCAO", "AGUARDANDO", "CONCLUIDO", "RECUSADO", "DUPLICADO"],
  AGENDADO: ["EM_TRIAGEM", "EM_EXECUCAO", "AGUARDANDO", "CONCLUIDO", "RECUSADO"],
  EM_EXECUCAO: ["AGENDADO", "AGUARDANDO", "CONCLUIDO"],
  AGUARDANDO: ["AGENDADO", "EM_EXECUCAO", "CONCLUIDO"],
  CONCLUIDO: ["EM_TRIAGEM"],
  RECUSADO: ["EM_TRIAGEM"],
  DUPLICADO: ["EM_TRIAGEM"],
};

/** Destinos que o técnico (sem permissão de triagem) pode escolher. */
const DESTINOS_TECNICO: StatusChamado[] = ["EM_EXECUCAO", "AGUARDANDO", "CONCLUIDO"];

/** Status que exigem justificativa escrita. */
export const EXIGE_JUSTIFICATIVA: StatusChamado[] = ["RECUSADO", "DUPLICADO"];

export function transicaoPermitida(de: StatusChamado, para: StatusChamado): boolean {
  return TRANSICOES[de].includes(para);
}

/** Destinos disponíveis para quem tem as permissões informadas. */
export function destinosPermitidos(de: StatusChamado, pode: (p: string) => boolean): StatusChamado[] {
  if (pode(P.chamadoTriar)) return TRANSICOES[de];
  if (pode(P.chamadoAtualizar)) return TRANSICOES[de].filter((s) => DESTINOS_TECNICO.includes(s));
  return [];
}

export interface PedidoMudanca {
  de: StatusChamado;
  para: StatusChamado;
  justificativa?: string | null;
  duplicadoDeId?: string | null;
  agendadoPara?: Date | null;
}

/** Valida uma mudança de status. Devolve a mensagem de erro, ou null se estiver tudo certo. */
export function validarMudanca(m: PedidoMudanca, pode: (p: string) => boolean): string | null {
  if (m.de === m.para) return "O chamado já está neste status.";
  if (!transicaoPermitida(m.de, m.para)) return `Não é possível passar de “${ROTULO_STATUS[m.de]}” para “${ROTULO_STATUS[m.para]}”.`;
  if (!destinosPermitidos(m.de, pode).includes(m.para)) return "Seu papel não permite esta mudança de status.";
  if (EXIGE_JUSTIFICATIVA.includes(m.para) && !m.justificativa?.trim()) return "Escreva a justificativa. Ela aparece para quem avisou.";
  if (m.para === "DUPLICADO" && !m.duplicadoDeId) return "Informe o protocolo do chamado original.";
  if (m.para === "AGENDADO" && !m.agendadoPara) return "Escolha a data do agendamento.";
  return null;
}

export const ROTULO_STATUS: Record<StatusChamado, string> = {
  RECEBIDO: "Recebido",
  EM_TRIAGEM: "Em triagem",
  AGENDADO: "Agendado",
  EM_EXECUCAO: "Em execução",
  AGUARDANDO: "Aguardando material ou terceiro",
  CONCLUIDO: "Concluído",
  RECUSADO: "Recusado",
  DUPLICADO: "Duplicado",
};

/** Rótulos em linguagem simples para a página pública. */
export const ROTULO_STATUS_PUBLICO: Record<StatusChamado, string> = {
  RECEBIDO: "Recebido",
  EM_TRIAGEM: "Em análise pela equipe",
  AGENDADO: "Agendado",
  EM_EXECUCAO: "Em conserto",
  AGUARDANDO: "Esperando material ou empresa",
  CONCLUIDO: "Resolvido",
  RECUSADO: "Não será atendido",
  DUPLICADO: "Juntado a outro aviso",
};

export const ROTULO_PRIORIDADE: Record<Prioridade, string> = { BAIXA: "Baixa", MEDIA: "Média", ALTA: "Alta", URGENTE: "Urgente" };

/** Prazos padrão (horas) quando não há configuração no banco. */
export const PRAZO_PADRAO_HORAS: Record<Prioridade, number> = { URGENTE: 4, ALTA: 24, MEDIA: 72, BAIXA: 168 };

export interface PrazoConfig {
  categoriaId: string | null;
  prioridade: Prioridade;
  horas: number;
}

/** Horas de prazo: específico da categoria → padrão da prioridade (banco) → padrão do sistema. */
export function horasDePrazo(categoriaId: string, prioridade: Prioridade, config: PrazoConfig[]): number {
  return (
    config.find((c) => c.categoriaId === categoriaId && c.prioridade === prioridade)?.horas ??
    config.find((c) => c.categoriaId === null && c.prioridade === prioridade)?.horas ??
    PRAZO_PADRAO_HORAS[prioridade]
  );
}

export function calcularPrazo(inicio: Date, horas: number): Date {
  return new Date(inicio.getTime() + horas * 3_600_000);
}

export type SituacaoPrazo = "vencido" | "vencendo" | "no-prazo" | "encerrado" | "sem-prazo";

/**
 * Situação do prazo. "vencendo" = falta menos de 25% do prazo total ou menos de 4 horas.
 */
export function situacaoPrazo(c: { status: StatusChamado; prazoEm: Date | null; createdAt: Date }, agora = new Date()): SituacaoPrazo {
  if (STATUS_ENCERRADOS.includes(c.status)) return "encerrado";
  if (!c.prazoEm) return "sem-prazo";
  const resta = c.prazoEm.getTime() - agora.getTime();
  if (resta <= 0) return "vencido";
  const total = c.prazoEm.getTime() - c.createdAt.getTime();
  if (resta < 4 * 3_600_000 || resta < total * 0.25) return "vencendo";
  return "no-prazo";
}

export const DIAS_PARA_REABRIR = 7;

/** O solicitante pode reabrir até 7 dias depois da conclusão. */
export function podeReabrir(c: { status: StatusChamado; concluidoEm: Date | null }, agora = new Date()): boolean {
  if (c.status !== "CONCLUIDO" || !c.concluidoEm) return false;
  return agora.getTime() - c.concluidoEm.getTime() <= DIAS_PARA_REABRIR * 86_400_000;
}

export function podeAvaliar(c: { status: StatusChamado; avaliado: boolean }): boolean {
  return c.status === "CONCLUIDO" && !c.avaliado;
}

/** Prioridade inicial de um aviso público. */
export function prioridadeInicial(urgente: boolean): Prioridade {
  return urgente ? "URGENTE" : "MEDIA";
}
