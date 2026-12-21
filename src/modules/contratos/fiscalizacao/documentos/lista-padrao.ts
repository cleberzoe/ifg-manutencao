import type { TipoContrato } from "@/generated/prisma/enums";

/**
 * Itens padrão da Lista de Verificação, por variação do contrato. Baseados nos modelos de
 * checklist da AGU e do Compras.gov.br (IN SEGES/MP nº 5/2017, Anexo VIII-B). A GEAD pode editar
 * nos modelos.
 */
export interface ItemVerificacaoPadrao {
  pergunta: string;
  documento: string;
  obrigatorio: boolean;
}

const COMUNS: ItemVerificacaoPadrao[] = [
  { pergunta: "A nota fiscal está em nome do IFG, com CNPJ, valor e descrição de acordo com o contrato?", documento: "Nota fiscal", obrigatorio: true },
  { pergunta: "A empresa mantém a regularidade fiscal e trabalhista (SICAF ou certidões válidas)?", documento: "SICAF ou certidões", obrigatorio: true },
  { pergunta: "O serviço ou fornecimento foi executado conforme o contrato no período?", documento: "Relatório do fiscal", obrigatorio: true },
  { pergunta: "As glosas do mês estão registradas e fundamentadas?", documento: "Registro de ocorrências / IMR", obrigatorio: false },
];

const DEDICACAO_EXCLUSIVA: ItemVerificacaoPadrao[] = [
  ...COMUNS,
  { pergunta: "A folha de pagamento do mês foi apresentada e confere com os postos contratados?", documento: "Folha de pagamento", obrigatorio: true },
  { pergunta: "Os salários foram pagos até o 5º dia útil?", documento: "Comprovantes de pagamento", obrigatorio: true },
  { pergunta: "O FGTS do mês foi recolhido?", documento: "Guia e comprovante do FGTS", obrigatorio: true },
  { pergunta: "O INSS do mês foi recolhido?", documento: "Guia e comprovante do INSS (DCTFWeb)", obrigatorio: true },
  { pergunta: "Vale-transporte e auxílio-alimentação foram fornecidos?", documento: "Comprovantes de entrega", obrigatorio: true },
  { pergunta: "Houve férias, afastamentos ou substituições cobertos sem falta de posto?", documento: "Controle de frequência", obrigatorio: false },
];

const FORNECIMENTO: ItemVerificacaoPadrao[] = [
  ...COMUNS.slice(0, 2),
  { pergunta: "Os bens entregues conferem em quantidade e especificação com a nota e o empenho?", documento: "Nota fiscal e termo de entrega", obrigatorio: true },
  { pergunta: "A entrega ocorreu no prazo e no local previstos?", documento: "Comprovante de entrega", obrigatorio: true },
];

export function itensVerificacaoPadrao(tipo: TipoContrato): ItemVerificacaoPadrao[] {
  if (tipo === "SERVICO_DEDICACAO_EXCLUSIVA") return DEDICACAO_EXCLUSIVA;
  if (tipo === "FORNECIMENTO" || tipo === "FORNECIMENTO_CONTINUO") return FORNECIMENTO;
  return COMUNS;
}
