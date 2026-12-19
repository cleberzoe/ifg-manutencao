import { db } from "./db";

type Tx = Pick<typeof db, "$queryRaw">;

/** Formata o número do protocolo: MAN-2027-000123 */
export function formatarProtocolo(prefixo: string, ano: number, numero: number): string {
  return `${prefixo}-${ano}-${String(numero).padStart(6, "0")}`;
}

/**
 * Gera o próximo número de protocolo de forma atômica (seguro com vários
 * acessos simultâneos): um único UPSERT com incremento no PostgreSQL.
 */
export async function proximoProtocolo(prefixo: string, data = new Date(), tx: Tx = db): Promise<string> {
  const ano = data.getFullYear();
  const linhas = await tx.$queryRaw<{ ultimo: number }[]>`
    INSERT INTO core_protocolo (id, prefixo, ano, ultimo, "createdAt", "updatedAt")
    VALUES (gen_random_uuid()::text, ${prefixo}, ${ano}, 1, now(), now())
    ON CONFLICT (prefixo, ano)
    DO UPDATE SET ultimo = core_protocolo.ultimo + 1, "updatedAt" = now()
    RETURNING ultimo`;
  const ultimo = linhas[0]?.ultimo;
  if (ultimo === undefined) throw new Error("Falha ao gerar protocolo");
  return formatarProtocolo(prefixo, ano, Number(ultimo));
}
