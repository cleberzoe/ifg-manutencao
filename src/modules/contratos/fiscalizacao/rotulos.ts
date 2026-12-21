import type { ModoGlosa, OrigemDadosNota, StatusFiscalizacao, StatusNota, TipoInstrumentoCobranca, TipoListaContratosGov, TipoRetencao } from "@/generated/prisma/enums";

export const ORDEM_STATUS: StatusFiscalizacao[] = [
  "RASCUNHO",
  "NOTAS_CONFERIDAS",
  "DOCUMENTOS_EM_REVISAO",
  "PROVISORIO_ASSINADO",
  "DEFINITIVO_ASSINADO",
  "LANCADO_CONTRATOSGOV",
  "CONCLUIDA",
];

export const ROTULO_STATUS_FISC: Record<StatusFiscalizacao, string> = {
  RASCUNHO: "Rascunho",
  NOTAS_CONFERIDAS: "Notas conferidas",
  DOCUMENTOS_EM_REVISAO: "Documentos em revisão",
  PROVISORIO_ASSINADO: "Recebimento provisório assinado",
  DEFINITIVO_ASSINADO: "Recebimento definitivo assinado",
  LANCADO_CONTRATOSGOV: "Lançado no Contratos.gov.br",
  CONCLUIDA: "Concluída",
};

/** O que falta fazer em cada etapa (e quem faz). */
export const PROXIMO_PASSO: Record<StatusFiscalizacao, string> = {
  RASCUNHO: "Fiscais: enviar e conferir as notas do mês.",
  NOTAS_CONFERIDAS: "Fiscais: gerar e revisar a Lista de Verificação e os Termos de Recebimento Provisório.",
  DOCUMENTOS_EM_REVISAO: "Fiscais: assinar os Termos de Recebimento Provisório.",
  PROVISORIO_ASSINADO: "Gestor: gerar e assinar o Termo de Recebimento Definitivo.",
  DEFINITIVO_ASSINADO: "Fiscal técnico: lançar o Instrumento de Cobrança no Contratos.gov.br.",
  LANCADO_CONTRATOSGOV: "Enviar o processo de pagamento ao setor financeiro e concluir.",
  CONCLUIDA: "Nada pendente.",
};

export const ROTULO_STATUS_NOTA: Record<StatusNota, string> = { RASCUNHO: "A conferir", CONFIRMADA: "Conferida" };

export const ROTULO_INSTRUMENTO: Record<TipoInstrumentoCobranca, string> = {
  NFE: "Nota Fiscal Eletrônica (material)",
  NFSE: "Nota Fiscal de Serviço Eletrônica",
  FATURA: "Fatura",
  RECIBO: "Recibo",
  BOLETO: "Boleto",
  OUTRO: "Outro documento de cobrança",
};

export const ROTULO_ORIGEM: Record<OrigemDadosNota, string> = { XML: "Lido do XML", IA: "Lido pela IA", MANUAL: "Digitado" };

export const ROTULO_RETENCAO: Record<TipoRetencao, string> = { INSS: "INSS", IR: "IR", CSLL: "CSLL", PIS: "PIS", COFINS: "COFINS", ISS: "ISS", OUTRA: "Outra" };

export const ROTULO_MODO_GLOSA: Record<ModoGlosa, string> = { VALOR: "Valor em reais", PERCENTUAL: "Percentual" };

export const ROTULO_TIPO_LISTA: Record<TipoListaContratosGov, string> = {
  FORNECIMENTO_BENS: "Fornecimento de bens",
  LOCACOES: "Locações",
  PEQUENOS_CREDORES: "Pequenos credores",
  PRESTACAO_SERVICOS: "Prestação de serviços",
  REALIZACAO_OBRAS: "Realização de obras",
};

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
/** "2026-11" → "novembro de 2026". */
export const mesPorExtenso = (c: string) => {
  const [a, m] = c.split("-").map(Number);
  return `${MESES[m! - 1]} de ${a}`;
};
/** "2026-11" → "11/2026". */
export const mesCurto = (c: string) => c.split("-").reverse().join("/");
