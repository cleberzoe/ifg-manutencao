import { Building2, KeyRound, Truck, LayoutGrid, MapPin, ScrollText, Users } from "lucide-react";
import { definirModulo } from "./modules/types";

/** Manifesto do núcleo: administração do sistema (sempre ativo). */
export const manifestoCore = definirModulo({
  id: "core",
  nome: "Administração do sistema",
  descricao: "Pessoas, papéis, locais, fornecedores e módulos.",
  icone: KeyRound,
  ativoPorPadrao: true,
  rotaBase: "/painel/admin",
  menu: [
    { rotulo: "Locais", href: "/painel/admin/locais", icone: MapPin, permissao: "core.local.gerenciar" },
    { rotulo: "Pessoas e papéis", href: "/painel/admin/pessoas", icone: Users, permissao: "core.usuario.gerenciar" },
    { rotulo: "Setores", href: "/painel/admin/setores", icone: Building2, permissao: "core.usuario.gerenciar" },
    { rotulo: "Fornecedores", href: "/painel/admin/fornecedores", icone: Truck, permissao: "core.fornecedor.gerenciar" },
    { rotulo: "Módulos", href: "/painel/admin/modulos", icone: LayoutGrid, permissao: "core.modulo.gerenciar" },
    { rotulo: "Auditoria", href: "/painel/admin/auditoria", icone: ScrollText, permissao: "core.auditoria.ver" },
  ],
  permissoes: [
    { codigo: "core.local.gerenciar", descricao: "Cadastrar e editar locais e QR codes" },
    { codigo: "core.usuario.gerenciar", descricao: "Cadastrar servidores, contas e papéis" },
    { codigo: "core.modulo.gerenciar", descricao: "Ativar e desativar módulos" },
    { codigo: "core.auditoria.ver", descricao: "Consultar o log de auditoria" },
    { codigo: "core.fornecedor.gerenciar", descricao: "Cadastrar fornecedores" },
  ],
  papeis: [
    {
      codigo: "admin",
      nome: "Administrador do sistema",
      descricao: "Pessoas, papéis, locais, categorias, QR codes e módulos.",
      permissoes: ["core.*"],
      nivelMinimo: "PRATA",
    },
  ],
});
