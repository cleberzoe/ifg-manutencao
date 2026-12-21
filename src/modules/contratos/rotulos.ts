import type { FuncaoContrato, SituacaoContrato, SituacaoMarco, TipoContrato, TipoMarco } from "@/generated/prisma/enums";

export const ROTULO_TIPO: Record<TipoContrato, string> = {
  SERVICO_DEDICACAO_EXCLUSIVA: "Serviço contínuo com dedicação exclusiva de mão de obra",
  SERVICO_CONTINUO: "Serviço contínuo sem dedicação exclusiva",
  SERVICO_ESCOPO: "Serviço não contínuo (por escopo)",
  FORNECIMENTO_CONTINUO: "Fornecimento contínuo",
  FORNECIMENTO: "Fornecimento",
  SERVICO_ENGENHARIA: "Serviço de engenharia",
  OBRA: "Obra",
  LOCACAO: "Locação",
  OUTRO: "Outro",
};

/** Versão curta, para tabelas. */
export const ROTULO_TIPO_CURTO: Record<TipoContrato, string> = {
  SERVICO_DEDICACAO_EXCLUSIVA: "Serviço com mão de obra exclusiva",
  SERVICO_CONTINUO: "Serviço contínuo",
  SERVICO_ESCOPO: "Serviço por escopo",
  FORNECIMENTO_CONTINUO: "Fornecimento contínuo",
  FORNECIMENTO: "Fornecimento",
  SERVICO_ENGENHARIA: "Serviço de engenharia",
  OBRA: "Obra",
  LOCACAO: "Locação",
  OUTRO: "Outro",
};

export const ROTULO_SITUACAO: Record<SituacaoContrato, string> = {
  VIGENTE: "Vigente",
  SUSPENSO: "Suspenso",
  ENCERRADO: "Encerrado",
  RESCINDIDO: "Rescindido",
};

export const ROTULO_FUNCAO: Record<FuncaoContrato, string> = {
  GESTOR: "Gestor do contrato",
  FISCAL_TECNICO: "Fiscal técnico",
  FISCAL_ADMINISTRATIVO: "Fiscal administrativo",
  FISCAL_SETORIAL: "Fiscal setorial",
};

export const ROTULO_FUNCAO_PLURAL: Record<FuncaoContrato, string> = {
  GESTOR: "Gestores",
  FISCAL_TECNICO: "Fiscais técnicos",
  FISCAL_ADMINISTRATIVO: "Fiscais administrativos",
  FISCAL_SETORIAL: "Fiscais setoriais",
};

export const ORDEM_FUNCAO: FuncaoContrato[] = ["GESTOR", "FISCAL_TECNICO", "FISCAL_ADMINISTRATIVO", "FISCAL_SETORIAL"];

export const ROTULO_MARCO: Record<TipoMarco, string> = {
  PRORROGACAO: "Prorrogação",
  REPACTUACAO: "Repactuação",
  REAJUSTE: "Reajuste",
  TERMO_ADITIVO: "Termo aditivo",
  APOSTILAMENTO: "Apostilamento",
  OUTRO: "Outro prazo",
};

export const ROTULO_SITUACAO_MARCO: Record<SituacaoMarco, string> = {
  PREVISTO: "Previsto",
  EM_ANDAMENTO: "Em andamento",
  CONCLUIDO: "Concluído",
  CANCELADO: "Cancelado",
};
