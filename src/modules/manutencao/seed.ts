import type { PrismaClient } from "@/generated/prisma/client";
import { CATEGORIAS_PADRAO } from "./categorias";
import { PRAZO_PADRAO_HORAS } from "./regras";

/**
 * Dados do módulo de Manutenções. Idempotente.
 * Sempre: categorias e prazos padrão. Com demo: chamados, serviços e agenda de exemplo.
 */
export async function seedManutencao(db: PrismaClient, { demo = true }: { demo?: boolean } = {}) {
  for (const [ordem, c] of CATEGORIAS_PADRAO.entries()) {
    await db.categoria.upsert({ where: { slug: c.slug }, create: { ...c, ordem }, update: { nome: c.nome, icone: c.icone, ajuda: c.ajuda, ordem } });
  }
  for (const [prioridade, horas] of Object.entries(PRAZO_PADRAO_HORAS)) {
    const p = prioridade as keyof typeof PRAZO_PADRAO_HORAS;
    const existe = await db.prazoAtendimento.findFirst({ where: { categoriaId: null, prioridade: p } });
    if (!existe) await db.prazoAtendimento.create({ data: { categoriaId: null, prioridade: p, horas } });
  }
  // Elétrica e hidráulica urgentes: 2 horas
  for (const slug of ["eletrica", "hidraulica"]) {
    const cat = await db.categoria.findUniqueOrThrow({ where: { slug } });
    await db.prazoAtendimento.upsert({
      where: { categoriaId_prioridade: { categoriaId: cat.id, prioridade: "URGENTE" } },
      create: { categoriaId: cat.id, prioridade: "URGENTE", horas: 2 },
      update: {},
    });
  }
  if (!demo) return;
  await (await import("./seed-chamados")).seedChamados(db);
  await (await import("./seed-agenda")).seedAgenda(db);
  await (await import("./servicos/agenda")).gerarOrdens();
}
