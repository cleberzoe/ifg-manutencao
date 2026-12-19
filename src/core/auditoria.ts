import { db } from "./db";
import type { Prisma } from "@/generated/prisma/client";

export interface RegistroAuditoria {
  usuarioId?: string | null;
  acao: string;
  entidade: string;
  entidadeId?: string | null;
  dados?: Prisma.InputJsonValue;
  ip?: string | null;
}

type Tx = Pick<typeof db, "logAuditoria">;

/** Registra quem fez o quê e quando. Use dentro da mesma transação da alteração. */
export async function auditar(reg: RegistroAuditoria, tx: Tx = db) {
  await tx.logAuditoria.create({
    data: {
      usuarioId: reg.usuarioId ?? null,
      createdById: reg.usuarioId ?? null,
      acao: reg.acao,
      entidade: reg.entidade,
      entidadeId: reg.entidadeId ?? null,
      dados: reg.dados,
      ip: reg.ip ?? null,
    },
  });
}
