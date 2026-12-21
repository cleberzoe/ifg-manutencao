import type { LucideIcon } from "lucide-react";
import type { NivelConfiabilidade } from "@/generated/prisma/enums";

export interface ItemMenu {
  rotulo: string;
  href: string;
  icone: LucideIcon;
  /** Permissão necessária para ver o item. Sem permissão = qualquer usuário logado. */
  permissao?: string;
}

export interface DefinicaoPapel {
  /** Código curto, sem o módulo (ex.: "gestor"). O código completo fica "manutencao:gestor". */
  codigo: string;
  nome: string;
  descricao: string;
  /** Permissões concedidas. Aceita curinga no fim: "manutencao.*". */
  permissoes: string[];
  /** Nível mínimo da conta gov.br para exercer o papel (equipe: PRATA). */
  nivelMinimo?: NivelConfiabilidade;
  /** Concedido automaticamente a todo servidor cadastrado, sem atribuição manual. */
  padraoServidor?: boolean;
}

export interface CartaoPainel {
  titulo: string;
  valor: string;
  descricao?: string;
  href?: string;
  destaque?: "normal" | "alerta" | "perigo";
}

export interface ModuleManifest {
  /** Identificador estável, igual ao nome da pasta (ex.: "manutencao"). */
  id: string;
  nome: string;
  descricao: string;
  icone: LucideIcon;
  /** Estado inicial; o administrador pode ligar/desligar depois. */
  ativoPorPadrao: boolean;
  /** Módulo ainda não implementado: mostra a página "em breve". */
  emBreve?: boolean;
  /** Para módulos "em breve": o que está previsto, mostrado na página do módulo. */
  previsto?: string[];
  /** Posição no menu e na visão geral (menor primeiro). Padrão: 100. */
  ordem?: number;
  /** Rota base da área interna (ex.: "/painel/manutencao"). */
  rotaBase: string;
  menu: ItemMenu[];
  permissoes: { codigo: string; descricao: string }[];
  papeis: DefinicaoPapel[];
  /** Cartões para o painel inicial, filtrados pelas permissões do usuário. */
  cartoesPainel?: (ctx: { usuarioId: string; temPermissao: (p: string) => boolean }) => Promise<CartaoPainel[]>;
}

export function definirModulo(m: ModuleManifest): ModuleManifest {
  return m;
}
