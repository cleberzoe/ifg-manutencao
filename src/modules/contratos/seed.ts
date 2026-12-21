import type { PrismaClient } from "@/generated/prisma/client";
import { hoje, somarDiasCal, somarMesesCal } from "./datas";
import { marcosIniciais } from "./regras";
import { glosaPercentual } from "./fiscalizacao/calculos";
import { LIMITE_PEQUENOS_CREDORES_2026 } from "./fiscalizacao/prazos";

/** Contratos de demonstração (só no seed de desenvolvimento). Fornecedores e CNPJs fictícios. */
export async function seedContratos(db: PrismaClient) {
  if (await db.contrato.count()) return;
  const dia = hoje();
  const fornecedor = async (cnpj: string, razaoSocial: string, nomeFantasia: string) =>
    (await db.fornecedor.upsert({ where: { cnpj }, create: { cnpj, razaoSocial, nomeFantasia }, update: {} })).id;
  const predial = await fornecedor("11222333000181", "Exemplo Manutenção Predial Ltda.", "Exemplo Predial");
  const limpeza = await fornecedor("99988877000108", "Limpeza Exemplo Serviços Ltda.", "Limpa Exemplo");
  const vigilancia = await fornecedor("99966655000186", "Vigilância Exemplo Ltda.", "Vigia Exemplo");
  const servidor = async (siape: string) => (await db.servidor.findUnique({ where: { siape } }))?.id;
  const [admin, gestora, tecnico, professor] = await Promise.all(["1000001", "1000002", "1000003", "1000004"].map(servidor));

  const dados = [
    {
      numero: "08/2024",
      tipo: "SERVICO_DEDICACAO_EXCLUSIVA" as const,
      objeto: "Prestação de serviços continuados de limpeza, asseio e conservação predial, com dedicação exclusiva de mão de obra.",
      fornecedorId: limpeza,
      processo: "23000.001234/2024-11",
      valorMensal: "38450.00",
      valorGlobal: "461400.00",
      vigenciaInicio: somarMesesCal(dia, -22),
      vigenciaFim: somarDiasCal(dia, 75),
      vigenciaMaxima: somarMesesCal(dia, 98),
      dataBase: somarMesesCal(somarDiasCal(dia, 40), -12),
      equipe: [
        [gestora, "GESTOR", false],
        [tecnico, "FISCAL_TECNICO", false],
        [admin, "FISCAL_ADMINISTRATIVO", false],
      ] as const,
    },
    {
      numero: "03/2025",
      tipo: "SERVICO_DEDICACAO_EXCLUSIVA" as const,
      objeto: "Serviços de vigilância patrimonial armada e desarmada, diurna e noturna.",
      fornecedorId: vigilancia,
      processo: "23000.000456/2025-02",
      valorMensal: "52300.00",
      valorGlobal: "627600.00",
      vigenciaInicio: somarMesesCal(dia, -8),
      vigenciaFim: somarMesesCal(dia, 4),
      vigenciaMaxima: somarMesesCal(dia, 112),
      dataBase: somarMesesCal(dia, -10),
      equipe: [
        [gestora, "GESTOR", false],
        [admin, "GESTOR", true],
        [professor, "FISCAL_SETORIAL", false],
        [admin, "FISCAL_ADMINISTRATIVO", false],
      ] as const,
    },
    {
      numero: "11/2025",
      tipo: "SERVICO_CONTINUO" as const,
      objeto: "Manutenção predial preventiva e corretiva, com fornecimento de materiais sob demanda.",
      fornecedorId: predial,
      processo: "23000.002020/2025-31",
      valorMensal: "12800.00",
      valorGlobal: "153600.00",
      vigenciaInicio: somarMesesCal(dia, -3),
      vigenciaFim: somarMesesCal(dia, 9),
      vigenciaMaxima: somarMesesCal(dia, 117),
      dataBase: somarMesesCal(dia, -4),
      indiceReajuste: "IPCA",
      equipe: [
        [gestora, "GESTOR", false],
        [tecnico, "FISCAL_TECNICO", false],
      ] as const,
    },
  ];
  for (const { equipe, ...c } of dados) {
    const criado = await db.contrato.create({ data: { ...c, prorrogavel: true } });
    const marcos = marcosIniciais(criado, dia);
    if (marcos.length) await db.contratoMarco.createMany({ data: marcos.map((m) => ({ ...m, contratoId: criado.id })) });
    for (const [servidorId, funcao, substituto] of equipe) {
      if (servidorId) await db.contratoResponsavel.create({ data: { contratoId: criado.id, servidorId, funcao, substituto, portaria: "Portaria nº 100/2025" } });
    }
  }
}

/** CNPJ fictício usado como tomador (o IFG) nas notas de demonstração. */
export const CNPJ_TOMADOR_DEMO = "12345678000195";

/**
 * Fiscalização de demonstração no contrato de limpeza: itens, empenho e o mês anterior
 * com duas notas (uma conferida e outra com glosa de 3,5%, ainda a conferir).
 */
export async function seedFiscalizacao(db: PrismaClient) {
  await db.configuracaoFiscalizacao.upsert({
    where: { id: "geral" },
    create: { id: "geral", limitePequenosCredores: LIMITE_PEQUENOS_CREDORES_2026, cnpjsTomador: [CNPJ_TOMADOR_DEMO] },
    update: {},
  });
  const c = await db.contrato.findFirst({ where: { numero: "08/2024" }, include: { fornecedor: true } });
  if (!c?.fornecedor || (await db.fiscalizacao.count({ where: { contratoId: c.id } }))) return;
  const usuario = (await db.usuario.findFirst({ where: { servidor: { siape: "1000003" } }, select: { id: true } }))?.id ?? null;

  await db.contrato.update({ where: { id: c.id }, data: { tipoLista: "PRESTACAO_SERVICOS" } });
  const postos = await db.contratoItem.create({
    data: { contratoId: c.id, numero: 1, descricao: "Postos de servente de limpeza, 44 horas semanais (6 postos)", unidade: "mês", quantidade: "12", valorUnitario: "26104.33" },
  });
  const encarregado = await db.contratoItem.create({
    data: { contratoId: c.id, numero: 2, descricao: "Posto de encarregado e materiais de limpeza", unidade: "mês", quantidade: "12", valorUnitario: "12345.67" },
  });
  await db.contratoEmpenho.create({ data: { contratoId: c.id, numero: "2026NE000123", subelemento: "37", valor: "461400.00", saldo: "230700.00" } });

  const dia = hoje();
  const inicioMes = new Date(Date.UTC(dia.getUTCFullYear(), dia.getUTCMonth(), 1));
  const competencia = new Date(Date.UTC(dia.getUTCFullYear(), dia.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
  const f = await db.fiscalizacao.create({ data: { contratoId: c.id, competencia, createdById: usuario } });
  await db.fiscalizacaoEvento.create({ data: { fiscalizacaoId: f.id, tipo: "criada", descricao: "Fiscalização aberta.", usuarioId: usuario } });

  const nota = (numero: string, item: { id: string; descricao: string; valorUnitario: { toString(): string } }, valor: number, status: "RASCUNHO" | "CONFIRMADA") =>
    db.notaFiscal.create({
      data: {
        fiscalizacaoId: f.id,
        origem: "MANUAL",
        tipoInstrumento: "NFSE",
        numero,
        dataEmissao: inicioMes,
        dataRecebimento: somarDiasCal(inicioMes, 1),
        cnpjEmitente: c.fornecedor!.cnpj,
        cnpjTomador: CNPJ_TOMADOR_DEMO,
        competencia,
        valorBruto: valor,
        status,
        confirmadaEm: status === "CONFIRMADA" ? new Date() : null,
        confirmadaPorId: status === "CONFIRMADA" ? usuario : null,
        createdById: usuario,
        itens: { create: [{ ordem: 1, descricao: item.descricao, unidade: "mês", quantidade: "1", valorUnitario: item.valorUnitario.toString(), valorTotal: valor, contratoItemId: item.id }] },
        retencoes: { create: [{ tipo: "INSS", valor: Math.round(valor * 0.11) }] },
      },
    });
  await nota("1201", postos, 2_610_433, "CONFIRMADA");
  const comGlosa = await nota("1202", encarregado, 1_234_567, "RASCUNHO");
  await db.glosa.create({
    data: {
      notaId: comGlosa.id,
      modo: "PERCENTUAL",
      percentual: "3.5",
      valor: glosaPercentual(1_234_567, "3.5"),
      motivo: "Posto de encarregado descoberto em parte do mês, conforme o Instrumento de Medição de Resultado.",
      fundamento: "Cláusula 12 do contrato; item 3 do IMR",
      createdById: usuario,
    },
  });
  await db.fiscalizacaoEvento.create({ data: { fiscalizacaoId: f.id, tipo: "nota", descricao: "Notas nº 1201 e 1202 registradas.", usuarioId: usuario } });
}
