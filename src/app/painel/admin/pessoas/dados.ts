import { db } from "@/core/db";
import { modulosAtivos, todosOsModulos } from "@/core/modules/registro";
import type { GrupoPapeis } from "./formulario";

export async function opcoesPessoa() {
  const setores = (await db.setor.findMany({ orderBy: { sigla: "asc" } })).map((s) => ({ id: s.id, sigla: s.sigla, rotulo: `${s.sigla} – ${s.nome}` }));
  const ativos = await modulosAtivos();
  const grupos: GrupoPapeis[] = todosOsModulos()
    .filter((m) => ativos.includes(m.id))
    .map((m) => ({
      modulo: m.id,
      nome: m.nome,
      papeis: m.papeis.filter((p) => !p.padraoServidor).map((p) => ({ codigo: `${m.id}:${p.codigo}`, nome: p.nome, descricao: p.descricao })),
    }))
    .filter((g) => g.papeis.length);
  return { setores, grupos };
}
