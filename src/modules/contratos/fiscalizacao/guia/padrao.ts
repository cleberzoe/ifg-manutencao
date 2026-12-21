/**
 * Versão inicial do guia, conferida em tutoriais de 2025 e 2026 (UFJF out/2026, UFSM 2026, INPE,
 * IFES e o manual do Contratos.gov.br). Entra pelo seed; depois a GEAD edita na tela.
 */
export const GUIA_PADRAO = {
  conferidoEm: "2026-12-21",
  linkManual:
    "https://www.gov.br/compras/pt-br/acesso-a-informacao/manuais/manual-contratos-gov-br-nova-versao/manual-contratos-gov-br-nova-versao.pdf/@@download/file",
  acesso: [
    "Entre em contratos.gov.br com a conta gov.br (ou certificado digital).",
    "Antes de lançar, confira o saldo do empenho em Ações › Empenhos.",
    "Em Contratos › Meus contratos, localize o contrato (ou o empenho), clique na engrenagem e em Instrumento de cobrança.",
    "Escolha o tipo e clique em Cadastrar instrumento de cobrança.",
  ].join("\n"),
  caminhoEmpenho:
    "Empenho sem contrato (compra direta): crie um contrato do tipo Empenho em Gestão contratual › Contratos e siga as mesmas abas.",
  alertas: [
    "Só clique em Criar instrumento de cobrança depois de preencher todas as abas: clicar antes dá erro e perde o que foi digitado.",
    "Não use Enter para trocar de campo; use Tab.",
    "Depois de criar, imprima o instrumento em PDF e junte ao processo de pagamento.",
    "Envie o processo ao setor financeiro na data do ateste: o prazo de pagamento conta dali.",
  ],
  abas: ["Dados do instrumento de cobrança", "Itens", "Termo de Recebimento Definitivo", "Outras informações", "Tributações", "Liquidação de despesa"],
  campos: [
    { aba: 1, rotulo: "Situação do fornecedor no SICAF", origem: "lembrete", ajuda: "Verde: regular. Vermelho: notifique a empresa e registre a notificação antes de seguir." },
    { aba: 1, rotulo: "Tipo de lista", origem: "tipo_lista", ajuda: "Vem do cadastro do contrato." },
    { aba: 1, rotulo: "Tipo de instrumento de cobrança", origem: "tipo_instrumento", ajuda: null },
    { aba: 1, rotulo: "Número", origem: "numero", ajuda: null },
    { aba: 1, rotulo: "Série", origem: "serie", ajuda: null },
    { aba: 1, rotulo: "Chave NFe", origem: "chave_nfe", ajuda: "Só para nota de material, com 44 dígitos." },
    { aba: 1, rotulo: "Data de emissão", origem: "data_emissao", ajuda: null },
    { aba: 1, rotulo: "Arquivo", origem: "arquivo", ajuda: "Anexe o PDF da nota." },
    { aba: 2, rotulo: "Itens", origem: "itens", ajuda: "Para cada item: escolha o item do histórico do contrato e digite a quantidade e o valor unitário faturados." },
    { aba: 2, rotulo: "Juros", origem: "juros", ajuda: null },
    { aba: 2, rotulo: "Multa", origem: "multa", ajuda: null },
    { aba: 2, rotulo: "Glosa", origem: "glosa", ajuda: "Total glosado na nota, calculado na fiscalização." },
    { aba: 2, rotulo: "Valor total faturado", origem: "valor_faturado", ajuda: "Calculado pelo Contratos.gov.br: só confira." },
    { aba: 2, rotulo: "Valor líquido", origem: "valor_liquido", ajuda: "Faturado + juros + multa − glosa. Calculado pelo Contratos.gov.br: só confira." },
    { aba: 3, rotulo: "Vinculação do TRD", origem: "trd", ajuda: "Opcional." },
    { aba: 4, rotulo: "Processo", origem: "processo_pagamento", ajuda: "O processo de pagamento, não o da contratação (que o sistema já traz)." },
    { aba: 4, rotulo: "Repactuação", origem: "repactuacao", ajuda: "Sim só se a nota for de repactuação." },
    { aba: 4, rotulo: "Referência", origem: "referencias", ajuda: "Mês/ano e valor de cada mês de referência." },
    { aba: 4, rotulo: "Empenhos", origem: "empenhos", ajuda: "Empenho, subelemento e valor. Prefira o empenho mais recente com saldo." },
    { aba: 4, rotulo: "Informações complementares", origem: "info_complementar", ajuda: "Opcional. Sugestão de texto." },
    { aba: 5, rotulo: "Retenções", origem: "retencoes", ajuda: "Aba informativa: confira com a nota." },
    { aba: 6, rotulo: "Dt. recebimento", origem: "data_recebimento", ajuda: "Data em que a nota foi recebida." },
    { aba: 6, rotulo: "Dt. liquidação de despesa", origem: "data_liquidacao", ajuda: "Data do ateste ou do recebimento definitivo." },
    { aba: 6, rotulo: "Dt. limite pagamento", origem: "data_limite_pagamento", ajuda: "O Contratos.gov.br calcula; confira com o prazo do Termo de Referência e ajuste se preciso." },
    { aba: 6, rotulo: "Atestado por", origem: "atestado_por", ajuda: null },
  ],
};
