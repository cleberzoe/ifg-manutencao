import type { PrismaClient } from "@/generated/prisma/client";
import type { Periodicidade } from "@/generated/prisma/enums";

const SERVICOS: [nome: string, p: Periodicidade, intervalo: number, locais: string[], checklist: string[], diasAteInicio: number][] = [
  ["Limpeza da caixa d'água", "MENSAL", 6, ["A", "B", "C"], ["Avisar a comunidade sobre a falta de água", "Fechar o registro", "Esvaziar e escovar as paredes", "Desinfetar com hipoclorito", "Anotar a data na tampa"], 10],
  ["Troca de filtros do ar-condicionado", "MENSAL", 1, ["B-T-LAB1", "B-T-LAB2", "C-T-BIB", "C-T-AUD"], ["Desligar o aparelho", "Lavar ou trocar o filtro", "Verificar dreno", "Ligar e testar"], 3],
  ["Recarga de extintores", "ANUAL", 1, ["A", "B", "C"], ["Conferir validade de todos os extintores", "Enviar para recarga", "Recolocar e lacrar"], 40],
  ["Dedetização", "MENSAL", 3, ["A", "B", "C", "EXT"], ["Avisar a comunidade", "Aplicação", "Registrar produto e lote"], 20],
  ["Poda e roçagem", "MENSAL", 2, ["EXT-QUAD", "EXT-EST"], ["Roçar áreas de grama", "Podar galhos baixos", "Recolher resíduos"], 6],
];

export async function seedAgenda(db: PrismaClient) {
  if ((await db.servicoRecorrente.count()) > 0) return;
  const tecnico = await db.usuario.findUnique({ where: { email: "tecnico@ifg.edu.br" } });
  for (const [nome, periodicidade, intervalo, codigos, itens, dias] of SERVICOS) {
    const locais = await db.local.findMany({ where: { codigo: { in: codigos } }, select: { id: true } });
    const inicio = new Date(Date.now() + dias * 86_400_000);
    inicio.setUTCHours(11, 0, 0, 0);
    await db.servicoRecorrente.create({
      data: {
        nome, periodicidade, intervalo, inicioEm: inicio, proximaEm: inicio, localIds: locais.map((l) => l.id), usuarioId: tecnico?.id ?? null,
        checklist: { create: itens.map((texto, ordem) => ({ texto, ordem })) },
      },
    });
  }
  const aud = await db.local.findUnique({ where: { codigo: "C-T-AUD" } });
  const d = new Date(Date.now() + 2 * 86_400_000);
  d.setUTCHours(17, 0, 0, 0);
  await db.eventoAgenda.create({ data: { titulo: "Auditório reservado: formatura", tipo: "INDISPONIBILIDADE", inicio: d, fim: new Date(d.getTime() + 4 * 3_600_000), localId: aud?.id } });
  const v = new Date(Date.now() + 4 * 86_400_000);
  v.setUTCHours(12, 0, 0, 0);
  await db.eventoAgenda.create({ data: { titulo: "Visita técnica: empresa de manutenção dos elevadores", tipo: "VISITA_TERCEIRO", inicio: v, fim: new Date(v.getTime() + 2 * 3_600_000) } });
}
