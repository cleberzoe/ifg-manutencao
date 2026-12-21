import { db } from "@/core/db";
import { formatarCnpj } from "@/core/cnpj";
import type { FuncaoContrato } from "@/generated/prisma/enums";
import { formatarDia, formatarMoeda, hoje } from "../../datas";
import { ROTULO_FUNCAO, ROTULO_TIPO } from "../../rotulos";
import { formatarCentavos, totaisDaNota } from "../calculos";
import { ROTULO_INSTRUMENTO, mesCurto, mesPorExtenso } from "../rotulos";
import { dataPorExtenso, reaisPorExtenso } from "./extenso";
import { itensVerificacaoPadrao } from "./lista-padrao";

/** Dados fixos do câmpus (mudam pouco; ficam no código e no README). */
export const CAMPUS = {
  orgao: "Instituto Federal de Educação, Ciência e Tecnologia de Goiás",
  nome: "Câmpus Senador Canedo",
  cidade: "Senador Canedo",
  uf: "GO",
  unidade: "Gerência de Administração",
};

export interface Campo {
  chave: string;
  descricao: string;
  exemplo: string;
  /** Texto livre que o fiscal escreve (ou a IA sugere) na revisão. */
  texto?: boolean;
  /** Lista: usar {{#chave}} … {{/chave}} com os subcampos. */
  lista?: { chave: string; descricao: string; exemplo: string }[];
}

/** Campos que os modelos podem usar. Aparece documentado na tela de modelos. */
export const CAMPOS: Campo[] = [
  { chave: "orgao", descricao: "Nome do órgão", exemplo: CAMPUS.orgao },
  { chave: "campus", descricao: "Nome do câmpus", exemplo: CAMPUS.nome },
  { chave: "unidade", descricao: "Unidade responsável", exemplo: CAMPUS.unidade },
  { chave: "contrato_numero", descricao: "Número do contrato", exemplo: "08/2024" },
  { chave: "contrato_objeto", descricao: "Objeto do contrato", exemplo: "Prestação de serviços continuados de limpeza…" },
  { chave: "contrato_tipo", descricao: "Tipo do contrato", exemplo: "Serviço contínuo com dedicação exclusiva de mão de obra" },
  { chave: "contrato_processo", descricao: "Processo do contrato", exemplo: "23000.001234/2024-11" },
  { chave: "contrato_vigencia", descricao: "Vigência", exemplo: "01/02/2025 a 06/03/2027" },
  { chave: "contrato_valor_mensal", descricao: "Valor mensal", exemplo: "R$ 38.450,00" },
  { chave: "contrato_valor_global", descricao: "Valor global", exemplo: "R$ 461.400,00" },
  { chave: "empresa_razao_social", descricao: "Razão social da contratada", exemplo: "Limpeza Exemplo Serviços Ltda." },
  { chave: "empresa_nome_fantasia", descricao: "Nome fantasia", exemplo: "Limpa Exemplo" },
  { chave: "empresa_cnpj", descricao: "CNPJ da contratada", exemplo: "99.988.877/0001-08" },
  { chave: "gestor_nome", descricao: "Gestor do contrato (titular)", exemplo: "Ana Gestora" },
  { chave: "gestor_siape", descricao: "SIAPE do gestor", exemplo: "1000002" },
  { chave: "gestor_portaria", descricao: "Portaria do gestor", exemplo: "Portaria nº 100/2025" },
  { chave: "fiscal_tecnico_nome", descricao: "Fiscal técnico (titular)", exemplo: "Bruno Técnico" },
  { chave: "fiscal_tecnico_siape", descricao: "SIAPE do fiscal técnico", exemplo: "1000003" },
  { chave: "fiscal_tecnico_portaria", descricao: "Portaria do fiscal técnico", exemplo: "Portaria nº 100/2025" },
  { chave: "fiscal_administrativo_nome", descricao: "Fiscal administrativo (titular)", exemplo: "Carla Admin" },
  { chave: "fiscal_administrativo_siape", descricao: "SIAPE do fiscal administrativo", exemplo: "1000001" },
  { chave: "fiscal_administrativo_portaria", descricao: "Portaria do fiscal administrativo", exemplo: "Portaria nº 100/2025" },
  { chave: "fiscal_setorial_nome", descricao: "Fiscal setorial (titular)", exemplo: "Diego Professor" },
  { chave: "responsavel_nome", descricao: "Quem assina este documento", exemplo: "Bruno Técnico" },
  { chave: "responsavel_siape", descricao: "SIAPE de quem assina", exemplo: "1000003" },
  { chave: "responsavel_funcao", descricao: "Função de quem assina", exemplo: "Fiscal técnico" },
  { chave: "responsavel_portaria", descricao: "Portaria de quem assina", exemplo: "Portaria nº 100/2025" },
  { chave: "mes_referencia", descricao: "Mês de referência por extenso", exemplo: "novembro de 2026" },
  { chave: "mes_referencia_curto", descricao: "Mês de referência", exemplo: "11/2026" },
  { chave: "periodo_inicio", descricao: "Primeiro dia do mês de referência", exemplo: "01/11/2026" },
  { chave: "periodo_fim", descricao: "Último dia do mês de referência", exemplo: "30/11/2026" },
  {
    chave: "notas",
    descricao: "Notas conferidas do mês (lista)",
    exemplo: "{{#notas}}{{numero}} – {{valor_liquido}}{{/notas}}",
    lista: [
      { chave: "numero", descricao: "Número (e série)", exemplo: "1202" },
      { chave: "tipo", descricao: "Tipo do documento", exemplo: "Nota Fiscal de Serviço Eletrônica" },
      { chave: "emissao", descricao: "Data de emissão", exemplo: "01/12/2026" },
      { chave: "valor_bruto", descricao: "Valor faturado", exemplo: "12.345,67" },
      { chave: "valor_glosa", descricao: "Glosa", exemplo: "432,10" },
      { chave: "valor_liquido", descricao: "Valor líquido", exemplo: "11.913,57" },
    ],
  },
  { chave: "notas_lista", descricao: "Números das notas em texto", exemplo: "nº 1201 e nº 1202" },
  { chave: "valor_bruto", descricao: "Soma dos valores faturados (com juros e multa)", exemplo: "R$ 38.450,00" },
  { chave: "valor_glosa", descricao: "Soma das glosas", exemplo: "R$ 432,10" },
  { chave: "valor_liquido", descricao: "Valor líquido (faturado − glosas)", exemplo: "R$ 38.017,90" },
  { chave: "valor_liquido_extenso", descricao: "Valor líquido por extenso", exemplo: "trinta e oito mil e dezessete reais e noventa centavos" },
  {
    chave: "glosas",
    descricao: "Glosas do mês (lista)",
    exemplo: "{{#glosas}}{{nota}}: {{valor}} – {{motivo}}{{/glosas}}",
    lista: [
      { chave: "nota", descricao: "Nota", exemplo: "1202" },
      { chave: "valor", descricao: "Valor", exemplo: "R$ 432,10" },
      { chave: "motivo", descricao: "Motivo", exemplo: "Posto descoberto em parte do mês" },
      { chave: "fundamento", descricao: "Fundamento", exemplo: "Cláusula 12; item 3 do IMR" },
    ],
  },
  {
    chave: "itens_verificacao",
    descricao: "Itens da Lista de Verificação (lista)",
    exemplo: "{{#itens_verificacao}}{{pergunta}} – {{resultado}}{{/itens_verificacao}}",
    lista: [
      { chave: "pergunta", descricao: "Item a verificar", exemplo: "O FGTS do mês foi recolhido?" },
      { chave: "documento", descricao: "Documento esperado", exemplo: "Guia e comprovante do FGTS" },
      { chave: "resultado", descricao: "Resultado", exemplo: "Conforme" },
      { chave: "observacao", descricao: "Observação", exemplo: "Guia paga em 07/12/2026" },
    ],
  },
  { chave: "glosas_texto", descricao: "Glosas em texto corrido", exemplo: "Glosa de R$ 432,10 na nota 1202: posto descoberto…" },
  { chave: "empenhos_lista", descricao: "Notas de empenho ativas", exemplo: "2026NE000123" },
  { chave: "processo_pagamento", descricao: "Processo de pagamento", exemplo: "23000.009999/2026-01" },
  { chave: "data_hoje", descricao: "Data da geração", exemplo: "21/12/2026" },
  { chave: "data_extenso", descricao: "Data da geração por extenso", exemplo: "21 de dezembro de 2026" },
  { chave: "local_data", descricao: "Local e data", exemplo: "Senador Canedo, 21 de dezembro de 2026" },
  { chave: "resumo_execucao", descricao: "Resumo da execução do mês (texto do fiscal)", exemplo: "Os serviços foram prestados…", texto: true },
  { chave: "ocorrencias", descricao: "Ocorrências do mês (texto do fiscal)", exemplo: "Sem ocorrências.", texto: true },
  { chave: "conclusao", descricao: "Conclusão (texto do fiscal ou do gestor)", exemplo: "Recebo provisoriamente os serviços…", texto: true },
];

/** Nomes aceitos nos modelos, inclusive "notas.numero". */
export const NOMES_CAMPOS = new Set(CAMPOS.flatMap((c) => [c.chave, ...(c.lista?.map((l) => `${c.chave}.${l.chave}`) ?? [])]));
export const CAMPOS_TEXTO = CAMPOS.filter((c) => c.texto).map((c) => c.chave);

export const marcadoresDesconhecidos = (marcadores: string[]) => marcadores.filter((m) => !NOMES_CAMPOS.has(m));

const RESULTADO = { CONFORME: "Conforme", NAO_CONFORME: "Não conforme", NAO_SE_APLICA: "Não se aplica" } as const;

const juntar = (l: string[]) => (l.length <= 1 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} e ${l.at(-1)}`);

/**
 * Valores de todos os campos para uma fiscalização. Só entram notas conferidas.
 * Tudo calculado aqui, no código; os textos livres vêm de `textos` (escritos pelo fiscal).
 */
export async function montarDados(fiscalizacaoId: string, opts: { responsavelId?: string | null; funcao?: FuncaoContrato | null; textos?: Record<string, string> } = {}) {
  const f = await db.fiscalizacao.findUniqueOrThrow({
    where: { id: fiscalizacaoId },
    include: {
      contrato: {
        include: {
          fornecedor: true,
          responsaveis: { where: { ativo: true }, orderBy: [{ substituto: "asc" }, { createdAt: "asc" }], include: { servidor: true } },
          empenhos: { where: { ativo: true }, orderBy: { numero: "asc" } },
        },
      },
      notas: { where: { status: "CONFIRMADA" }, orderBy: { dataEmissao: "asc" }, include: { glosas: { orderBy: { createdAt: "asc" } } } },
      verificacoes: { orderBy: { ordem: "asc" } },
    },
  });
  const c = f.contrato;
  const pessoa = (funcao: FuncaoContrato) => c.responsaveis.find((r) => r.funcao === funcao && !r.substituto) ?? c.responsaveis.find((r) => r.funcao === funcao);
  const dadosPessoa = (prefixo: string, funcao: FuncaoContrato) => {
    const r = pessoa(funcao);
    return { [`${prefixo}_nome`]: r?.servidor.nome ?? "", [`${prefixo}_siape`]: r?.servidor.siape ?? "", [`${prefixo}_portaria`]: r?.portaria ?? "" };
  };
  const resp = opts.responsavelId ? c.responsaveis.find((r) => r.servidorId === opts.responsavelId && (!opts.funcao || r.funcao === opts.funcao)) : null;

  const [ano, mes] = f.competencia.split("-").map(Number) as [number, number];
  const inicio = new Date(Date.UTC(ano, mes - 1, 1));
  const fim = new Date(Date.UTC(ano, mes, 0));
  const dia = hoje();

  const notas = f.notas.map((n) => ({ n, t: totaisDaNota(n) }));
  const soma = notas.reduce((s, { t }) => ({ bruto: s.bruto + t.bruto + t.juros + t.multa, glosa: s.glosa + t.glosa, liquido: s.liquido + t.liquido }), { bruto: 0, glosa: 0, liquido: 0 });
  const numeroNota = (n: { numero: string; serie: string | null }) => (n.serie ? `${n.numero}, série ${n.serie}` : n.numero);
  const glosas = f.notas.flatMap((n) => n.glosas.map((g) => ({ nota: numeroNota(n), valor: `R$ ${formatarCentavos(g.valor)}`, motivo: g.motivo, fundamento: g.fundamento ?? "" })));

  const textos = opts.textos ?? {};
  return {
    orgao: CAMPUS.orgao,
    campus: CAMPUS.nome,
    unidade: CAMPUS.unidade,
    contrato_numero: c.numero,
    contrato_objeto: c.objeto,
    contrato_tipo: ROTULO_TIPO[c.tipo],
    contrato_processo: c.processo ?? "",
    contrato_vigencia: `${formatarDia(c.vigenciaInicio)} a ${formatarDia(c.vigenciaFim)}`,
    contrato_valor_mensal: c.valorMensal ? formatarMoeda(c.valorMensal) : "",
    contrato_valor_global: c.valorGlobal ? formatarMoeda(c.valorGlobal) : "",
    empresa_razao_social: c.fornecedor?.razaoSocial ?? "",
    empresa_nome_fantasia: c.fornecedor?.nomeFantasia ?? c.fornecedor?.razaoSocial ?? "",
    empresa_cnpj: c.fornecedor ? formatarCnpj(c.fornecedor.cnpj) : "",
    ...dadosPessoa("gestor", "GESTOR"),
    ...dadosPessoa("fiscal_tecnico", "FISCAL_TECNICO"),
    ...dadosPessoa("fiscal_administrativo", "FISCAL_ADMINISTRATIVO"),
    fiscal_setorial_nome: pessoa("FISCAL_SETORIAL")?.servidor.nome ?? "",
    responsavel_nome: resp?.servidor.nome ?? "",
    responsavel_siape: resp?.servidor.siape ?? "",
    responsavel_funcao: resp ? ROTULO_FUNCAO[resp.funcao] : "",
    responsavel_portaria: resp?.portaria ?? "",
    mes_referencia: mesPorExtenso(f.competencia),
    mes_referencia_curto: mesCurto(f.competencia),
    periodo_inicio: formatarDia(inicio),
    periodo_fim: formatarDia(fim),
    notas: notas.map(({ n, t }) => ({
      numero: numeroNota(n),
      tipo: ROTULO_INSTRUMENTO[n.tipoInstrumento],
      emissao: formatarDia(n.dataEmissao),
      valor_bruto: formatarCentavos(t.bruto + t.juros + t.multa),
      valor_glosa: formatarCentavos(t.glosa),
      valor_liquido: formatarCentavos(t.liquido),
    })),
    notas_lista: juntar(f.notas.map((n) => `nº ${numeroNota(n)}`)),
    valor_bruto: `R$ ${formatarCentavos(soma.bruto)}`,
    valor_glosa: `R$ ${formatarCentavos(soma.glosa)}`,
    valor_liquido: `R$ ${formatarCentavos(soma.liquido)}`,
    valor_liquido_extenso: reaisPorExtenso(soma.liquido),
    glosas,
    glosas_texto: glosas.length ? glosas.map((g) => `Glosa de ${g.valor} na nota ${g.nota}: ${g.motivo}${g.fundamento ? ` (${g.fundamento})` : ""}.`).join(" ") : "Não houve glosa.",
    // Respostas do fiscal; sem lista iniciada, os itens padrão do tipo "a verificar"
    itens_verificacao: f.verificacoes.length
      ? f.verificacoes.map((v) => ({ pergunta: v.pergunta, documento: v.documento ?? "", resultado: v.resposta ? RESULTADO[v.resposta] : "A verificar", observacao: v.observacao ?? "" }))
      : itensVerificacaoPadrao(c.tipo).map((i) => ({ pergunta: i.pergunta, documento: i.documento, resultado: "A verificar", observacao: "" })),
    empenhos_lista: juntar(c.empenhos.map((e) => e.numero)),
    processo_pagamento: f.processoPagamento ?? "",
    data_hoje: formatarDia(dia),
    data_extenso: dataPorExtenso(dia),
    local_data: `${CAMPUS.cidade}, ${dataPorExtenso(dia)}`,
    resumo_execucao: textos.resumo_execucao ?? "",
    ocorrencias: textos.ocorrencias ?? "",
    conclusao: textos.conclusao ?? "",
    /** Para as conferências (não é campo de modelo). */
    _conferencia: { competencia: f.competencia, liquidoCentavos: soma.liquido, contrato: c.numero, quantidadeNotas: f.notas.length },
  };
}

export type DadosDocumento = Awaited<ReturnType<typeof montarDados>>;
