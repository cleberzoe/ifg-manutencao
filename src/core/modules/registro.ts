import { cache } from "react";
import { db } from "@/core/db";
import { manifestoCore } from "@/core/module";
import { MODULOS } from "@/modules/_registro.generated";
import type { ModuleManifest } from "./types";

/** Todos os manifestos: o core e os encontrados em src/modules/<id>/module.ts. */
export function todosOsModulos(): ModuleManifest[] {
  return [manifestoCore, ...[...MODULOS].sort((a, b) => (a.ordem ?? 100) - (b.ordem ?? 100))];
}

export function modulo(id: string): ModuleManifest | undefined {
  return todosOsModulos().find((m) => m.id === id);
}

/** Ids dos módulos ativos (configuração no banco, senão o padrão do manifesto). */
export const modulosAtivos = cache(async (): Promise<string[]> => {
  const config = await db.moduloConfig.findMany();
  const mapa = new Map(config.map((c) => [c.id, c.ativo]));
  return todosOsModulos()
    .filter((m) => m.id === "core" || (!m.emBreve && (mapa.get(m.id) ?? m.ativoPorPadrao)))
    .map((m) => m.id);
});

/**
 * Sincroniza a tabela de papéis com os manifestos. Chamado no seed e no
 * início do servidor (instrumentation.ts). Idempotente.
 */
export async function sincronizarPapeis() {
  for (const m of todosOsModulos()) {
    for (const p of m.papeis) {
      const codigo = `${m.id}:${p.codigo}`;
      const dados = {
        modulo: m.id,
        nome: p.nome,
        descricao: p.descricao,
        permissoes: p.permissoes,
        nivelMinimo: p.nivelMinimo ?? "BRONZE",
      } as const;
      await db.papel.upsert({ where: { codigo }, create: { codigo, ...dados }, update: dados });
    }
  }
}
