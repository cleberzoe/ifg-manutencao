import { db } from "@/core/db";
import { achatarArvore, arvoreDeLocais } from "@/core/locais/servico";
import type { OpcaoCategoria, OpcaoLocal } from "../ui/formulario-aviso";

/** Locais que podem receber aviso (ambientes e áreas externas ativas), com o bloco de cada um. */
export async function opcoesDeLocal(): Promise<OpcaoLocal[]> {
  const plano = achatarArvore(await arvoreDeLocais(true));
  return plano
    .filter((l) => l.tipo === "AMBIENTE" || (l.tipo === "AREA_EXTERNA" && l.filhos.length === 0))
    .map((l) => ({ id: l.id, codigo: l.codigo, nome: l.nome, caminho: l.caminho, bloco: l.caminho.split(" › ")[0] ?? "Outros" }));
}

export async function opcoesDeCategoria(): Promise<OpcaoCategoria[]> {
  return db.categoria.findMany({ where: { ativo: true }, orderBy: { ordem: "asc" }, select: { id: true, nome: true, icone: true, ajuda: true } });
}
