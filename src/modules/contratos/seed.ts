import type { PrismaClient } from "@/generated/prisma/client";
import { hoje, somarDiasCal, somarMesesCal } from "./datas";
import { marcosIniciais } from "./regras";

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
