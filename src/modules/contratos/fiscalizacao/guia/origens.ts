import { formatarDia } from "../../datas";
import { formatarCentavos } from "../calculos";
import { mesCurto } from "../rotulos";

/** Dados de uma nota conferida, já calculados pelo sistema, para o guia. */
export interface ContextoGuia {
  tipoLista: string | null;
  instrumento: string;
  numero: string;
  serie: string | null;
  chave: string | null;
  ehNfe: boolean;
  emissao: Date;
  arquivoNome: string | null;
  itens: { item: string; descricao: string; quantidade: string; valorUnitario: string }[];
  juros: number;
  multa: number;
  glosa: number;
  faturado: number;
  liquido: number;
  processoPagamento: string | null;
  referencias: { competencia: string; valor: number | null }[];
  empenhos: { numero: string; subelemento: string | null; saldo: number | null; maisRecente: boolean }[];
  retencoes: { tipo: string; valor: number }[];
  recebimento: Date | null;
  liquidacao: Date | null;
  limitePagamento: Date | null;
  limiteTermoReferencia: Date | null;
  diasPrazo: number;
  atestadoPor: string | null;
  glosasTexto: string | null;
  mes: string;
}

export interface ValorGuia {
  /** Valor para digitar (com botão de copiar). null: o campo é só lembrete. */
  valor: string | null;
  /** Vários valores (um por item, empenho, retenção…). */
  linhas?: { rotulo: string; valor: string }[];
  /** Explicação calculada para este caso (ex.: qual empenho usar). */
  nota?: string;
}

/** Formato aceito pelo Contratos.gov.br: vírgula decimal, sem símbolo de moeda. */
const reais = (c: number) => formatarCentavos(c);
const dia = (d: Date | null) => (d ? formatarDia(d) : null);

export const ORIGENS: Record<string, { descricao: string; valor: (c: ContextoGuia) => ValorGuia }> = {
  lembrete: { descricao: "Só o texto de ajuda (sem valor)", valor: () => ({ valor: null }) },
  tipo_lista: {
    descricao: "Tipo de lista do contrato",
    valor: (c) => (c.tipoLista ? { valor: c.tipoLista } : { valor: null, nota: "Cadastre o tipo de lista no contrato." }),
  },
  tipo_instrumento: { descricao: "Tipo de instrumento da nota", valor: (c) => ({ valor: c.instrumento }) },
  numero: { descricao: "Número da nota", valor: (c) => ({ valor: c.numero }) },
  serie: { descricao: "Série da nota", valor: (c) => (c.serie ? { valor: c.serie } : { valor: null, nota: "A nota não tem série: deixe em branco." }) },
  chave_nfe: {
    descricao: "Chave da NF-e (44 dígitos)",
    valor: (c) => (c.ehNfe && c.chave ? { valor: c.chave } : { valor: null, nota: "Só para nota de material (NF-e). Deixe em branco." }),
  },
  data_emissao: { descricao: "Data de emissão", valor: (c) => ({ valor: formatarDia(c.emissao) }) },
  arquivo: {
    descricao: "Arquivo da nota (lembrete com o nome)",
    valor: (c) => ({ valor: null, nota: c.arquivoNome ? `Anexe o arquivo “${c.arquivoNome}”.` : "Esta nota não tem PDF no sistema: anexe o PDF que a empresa enviou." }),
  },
  itens: {
    descricao: "Itens da nota (item do contrato, quantidade, valor unitário)",
    valor: (c) => ({
      valor: null,
      linhas: c.itens.flatMap((i, n) => [
        { rotulo: `Item ${n + 1}: item do contrato`, valor: i.item },
        { rotulo: `Item ${n + 1}: quantidade faturada`, valor: i.quantidade },
        { rotulo: `Item ${n + 1}: valor unitário faturado`, valor: i.valorUnitario },
      ]),
    }),
  },
  juros: { descricao: "Juros", valor: (c) => ({ valor: reais(c.juros) }) },
  multa: { descricao: "Multa", valor: (c) => ({ valor: reais(c.multa) }) },
  glosa: { descricao: "Glosa (total da nota)", valor: (c) => ({ valor: reais(c.glosa) }) },
  valor_faturado: { descricao: "Valor total faturado (conferência)", valor: (c) => ({ valor: reais(c.faturado) }) },
  valor_liquido: { descricao: "Valor líquido (conferência)", valor: (c) => ({ valor: reais(c.liquido) }) },
  trd: {
    descricao: "Vinculação do TRD (lembrete com o líquido)",
    valor: (c) => ({ valor: null, nota: `Se vincular, a soma dos termos tem de ser ${reais(c.liquido)}.` }),
  },
  processo_pagamento: {
    descricao: "Processo de pagamento",
    valor: (c) => (c.processoPagamento ? { valor: c.processoPagamento } : { valor: null, nota: "Informe o processo de pagamento na fiscalização do mês." }),
  },
  repactuacao: { descricao: "Repactuação (Não)", valor: () => ({ valor: "Não" }) },
  referencias: {
    descricao: "Mês de referência e valor",
    valor: (c) => ({
      valor: null,
      linhas: c.referencias.map((r) => ({ rotulo: mesCurto(r.competencia), valor: r.valor === null ? "informe o valor deste mês" : reais(r.valor) })),
      nota: c.referencias.length > 1 ? "A nota cobre mais de um mês: divida o valor entre eles conforme a nota." : undefined,
    }),
  },
  empenhos: {
    descricao: "Empenhos ativos do contrato",
    valor: (c) => ({
      valor: null,
      linhas: c.empenhos.map((e) => ({
        rotulo: `${e.maisRecente ? "Mais recente: " : ""}${e.subelemento ? `subelemento ${e.subelemento}` : "empenho"}${e.saldo !== null ? `, saldo ${reais(e.saldo)}` : ""}`,
        valor: e.numero,
      })),
      nota: c.empenhos.length ? `Valor a lançar no empenho: ${reais(c.liquido)}. Confira o saldo em Ações › Empenhos.` : "Cadastre os empenhos no contrato.",
    }),
  },
  info_complementar: {
    descricao: "Sugestão para Informações complementares",
    valor: (c) => ({ valor: `Ref. ${c.mes}. Nota ${c.numero}.${c.glosa ? ` Glosa de ${reais(c.glosa)}${c.glosasTexto ? `: ${c.glosasTexto}` : ""}.` : ""}` }),
  },
  retencoes: {
    descricao: "Retenções da nota",
    valor: (c) => (c.retencoes.length ? { valor: null, linhas: c.retencoes.map((r) => ({ rotulo: r.tipo, valor: reais(r.valor) })) } : { valor: null, nota: "Sem retenções destacadas na nota." }),
  },
  data_recebimento: {
    descricao: "Data de recebimento da nota",
    valor: (c) => (c.recebimento ? { valor: formatarDia(c.recebimento) } : { valor: null, nota: "Informe a data de recebimento na nota." }),
  },
  data_liquidacao: {
    descricao: "Data de liquidação (ateste ou definitivo)",
    valor: (c) => (c.liquidacao ? { valor: formatarDia(c.liquidacao) } : { valor: null, nota: "Ainda sem ateste: use a data do recebimento definitivo." }),
  },
  data_limite_pagamento: {
    descricao: "Data limite de pagamento (IN 77/2022)",
    valor: (c) => ({
      valor: dia(c.limitePagamento),
      nota: `${c.diasPrazo} dias úteis pela IN 77/2022.${c.limiteTermoReferencia ? ` O Termo de Referência dá ${formatarDia(c.limiteTermoReferencia)}: confira qual vale.` : ""}`,
    }),
  },
  atestado_por: {
    descricao: "Responsável pelo ateste",
    valor: (c) => (c.atestadoPor ? { valor: c.atestadoPor } : { valor: null, nota: "Quem aprovar o Termo de Recebimento Definitivo." }),
  },
};

export const NOMES_ORIGENS = Object.keys(ORIGENS);

export function valorDoCampo(origem: string, c: ContextoGuia): ValorGuia {
  return (ORIGENS[origem] ?? ORIGENS.lembrete!).valor(c);
}
