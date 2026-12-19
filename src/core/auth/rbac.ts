import type { NivelConfiabilidade } from "@/generated/prisma/enums";

/** Ordem dos níveis de confiabilidade do gov.br. LOCAL = conta de desenvolvimento. */
const ORDEM: Record<NivelConfiabilidade, number> = { BRONZE: 1, PRATA: 2, OURO: 3, LOCAL: 3 };

export function nivelAtende(nivel: NivelConfiabilidade, minimo: NivelConfiabilidade): boolean {
  return ORDEM[nivel] >= ORDEM[minimo];
}

export interface PapelEfetivo {
  codigo: string; // "manutencao:gestor"
  modulo: string;
  permissoes: string[];
  nivelMinimo: NivelConfiabilidade;
}

export interface SujeitoRbac {
  nivel: NivelConfiabilidade;
  papeis: PapelEfetivo[];
  modulosAtivos: string[];
}

/** "manutencao.*" casa com "manutencao.chamado.ver"; "*" casa com tudo. */
export function permissaoCasa(concedida: string, pedida: string): boolean {
  if (concedida === "*" || concedida === pedida) return true;
  if (concedida.endsWith(".*")) return pedida.startsWith(concedida.slice(0, -1));
  return false;
}

/** Papéis que o usuário realmente pode exercer (nível gov.br suficiente). */
export function papeisValidos(s: SujeitoRbac): PapelEfetivo[] {
  return s.papeis.filter((p) => nivelAtende(s.nivel, p.nivelMinimo));
}

/**
 * Verifica uma permissão "modulo.recurso.acao".
 * Regras: o módulo precisa estar ativo (exceto "core"), e o papel precisa
 * ser do próprio módulo (gestor em Manutenções não vale em Contratos).
 */
export function temPermissao(s: SujeitoRbac, permissao: string): boolean {
  const modulo = permissao.split(".")[0] ?? "";
  if (modulo !== "core" && !s.modulosAtivos.includes(modulo)) return false;
  return papeisValidos(s).some(
    (p) => (p.modulo === modulo || p.modulo === "core") && p.permissoes.some((c) => permissaoCasa(c, permissao)),
  );
}

/** Papéis que o usuário tem mas não pode exercer por nível gov.br insuficiente. */
export function papeisBloqueadosPorNivel(s: SujeitoRbac): PapelEfetivo[] {
  return s.papeis.filter((p) => !nivelAtende(s.nivel, p.nivelMinimo));
}
