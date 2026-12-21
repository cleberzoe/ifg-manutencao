import { CalendarClock, Handshake } from "lucide-react";
import { definirModulo } from "@/core/modules/types";
import { P } from "./permissoes";

export { P };

/** Contratos administrativos: vigências, prazos, gestores e fiscais. */
export default definirModulo({
  id: "contratos",
  nome: "Contratos",
  descricao: "Contratos, vigências, prorrogações, repactuações, gestores e fiscais.",
  icone: Handshake,
  ativoPorPadrao: true,
  ordem: 20,
  rotaBase: "/painel/contratos",
  menu: [
    { rotulo: "Contratos", href: "/painel/contratos", icone: Handshake, permissao: P.ver },
    { rotulo: "Prazos", href: "/painel/contratos/prazos", icone: CalendarClock, permissao: P.ver },
  ],
  permissoes: [
    { codigo: P.ver, descricao: "Consultar contratos, prazos e equipe de fiscalização" },
    { codigo: P.gerenciar, descricao: "Cadastrar contratos, designar gestores e fiscais e registrar prazos" },
  ],
  cartoesPainel: async (ctx) => (await import("./servicos/cartoes")).cartoesContratos(ctx),
  papeis: [
    {
      codigo: "gestor",
      nome: "Gestão de contratos",
      descricao: "Cadastra contratos, designa gestores e fiscais e acompanha prorrogações e repactuações.",
      permissoes: ["contratos.*"],
      nivelMinimo: "PRATA",
    },
    {
      codigo: "fiscal",
      nome: "Fiscal ou gestor de contrato",
      descricao: "Consulta os contratos, a equipe de fiscalização e os prazos.",
      permissoes: [P.ver],
    },
  ],
});
