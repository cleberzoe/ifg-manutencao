import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function criar() {
  // Abrir uma conexão custa várias idas ao banco. O padrão do pg fecha as paradas após 10 s,
  // e quase todo clique no menu pagava essa abertura; aqui elas ficam prontas por mais tempo.
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, idleTimeoutMillis: 60_000, keepAlive: true });
  // Conexão parada derrubada pelo servidor (o Neon suspende o banco): o pool abre outra na próxima consulta
  pool.on("error", (e) => console.error("[banco] Conexão parada encerrada:", e.message));
  // Na Vercel, fecha as conexões antes de a função ser suspensa
  if (process.env.VERCEL) attachDatabasePool(pool);
  return new PrismaClient({ adapter: new PrismaPg(pool) });
}

export const db = globalForPrisma.prisma ?? criar();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
