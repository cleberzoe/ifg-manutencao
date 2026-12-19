import { randomBytes } from "node:crypto";
import type { PrismaClient } from "@/generated/prisma/client";
import type { Prioridade, StatusChamado } from "@/generated/prisma/enums";
import { formatarProtocolo } from "@/core/protocolo";
import { calcularPrazo, PRAZO_PADRAO_HORAS } from "./regras";

const EXEMPLOS: [local: string, categoria: string, descricao: string, status: StatusChamado, prioridade: Prioridade, diasAtras: number][] = [
  ["B-T-LAB2", "ar-condicionado", "Ar-condicionado não liga desde segunda.", "EM_TRIAGEM", "ALTA", 2],
  ["B-T-BAN-M", "hidraulica", "Torneira da pia do meio vazando sem parar.", "RECEBIDO", "URGENTE", 0],
  ["B-1-S201", "eletrica", "Duas lâmpadas queimadas no fundo da sala.", "AGENDADO", "MEDIA", 3],
  ["C-T-CANT", "limpeza", "Lixeiras cheias perto das mesas.", "CONCLUIDO", "BAIXA", 6],
  ["B-T-S101", "mobiliario", "Três carteiras com o assento solto.", "AGUARDANDO", "MEDIA", 9],
  ["EXT-EST", "seguranca", "Poste do estacionamento apagado à noite.", "EM_EXECUCAO", "ALTA", 4],
  ["C-T-BIB", "informatica", "Wi-Fi caindo toda hora na biblioteca.", "RECEBIDO", "MEDIA", 1],
  ["EXT-QUAD", "jardinagem", "Mato alto em volta da quadra.", "RECEBIDO", "BAIXA", 12],
];

export async function seedChamados(db: PrismaClient) {
  if ((await db.chamado.count()) > 0) return;
  const ano = new Date().getFullYear();
  let n = 0;
  for (const [codigo, slug, descricao, status, prioridade, dias] of EXEMPLOS) {
    const local = await db.local.findUnique({ where: { codigo } });
    const cat = await db.categoria.findUnique({ where: { slug } });
    if (!local || !cat) continue;
    n++;
    const criado = new Date(Date.now() - dias * 86_400_000 - 3_600_000);
    const c = await db.chamado.create({
      data: {
        protocolo: formatarProtocolo("MAN", ano, n),
        localId: local.id,
        categoriaId: cat.id,
        descricao,
        status,
        prioridade,
        urgente: prioridade === "URGENTE",
        prazoEm: calcularPrazo(criado, PRAZO_PADRAO_HORAS[prioridade]),
        origem: "QRCODE",
        chaveAcompanhamento: randomBytes(18).toString("base64url"),
        agendadoPara: status === "AGENDADO" ? new Date(Date.now() + 86_400_000 + 3 * 3_600_000) : null,
        concluidoEm: status === "CONCLUIDO" ? new Date(criado.getTime() + 86_400_000) : null,
        createdAt: criado,
      },
    });
    await db.chamadoEvento.create({ data: { chamadoId: c.id, tipo: "CRIADO", publico: true, texto: "Aviso recebido.", statusPara: "RECEBIDO", createdAt: criado } });
    if (status !== "RECEBIDO") {
      await db.chamadoEvento.create({ data: { chamadoId: c.id, tipo: "STATUS", publico: true, statusDe: "RECEBIDO", statusPara: status, createdAt: new Date(criado.getTime() + 3_600_000) } });
    }
  }
  await db.protocolo.upsert({ where: { prefixo_ano: { prefixo: "MAN", ano } }, create: { prefixo: "MAN", ano, ultimo: n }, update: { ultimo: n } });
}
