import { BookOpenCheck, CalendarClock, ClipboardList, FileText, Handshake, SlidersHorizontal } from "lucide-react";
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
    { rotulo: "Minhas pendências", href: "/painel/contratos/pendencias", icone: ClipboardList, permissao: P.fiscalizacaoVer },
    { rotulo: "Modelos de documentos", href: "/painel/contratos/modelos", icone: FileText, permissao: P.modeloGerenciar },
    { rotulo: "Guia do Contratos.gov.br", href: "/painel/contratos/guia", icone: BookOpenCheck, permissao: P.modeloGerenciar },
    { rotulo: "Configurar fiscalização", href: "/painel/contratos/configuracao", icone: SlidersHorizontal, permissao: P.gerenciar },
  ],
  permissoes: [
    { codigo: P.ver, descricao: "Consultar contratos, prazos e equipe de fiscalização" },
    { codigo: P.gerenciar, descricao: "Cadastrar contratos, designar gestores e fiscais e registrar prazos (vê a fiscalização de todos)" },
    { codigo: P.fiscalizacaoVer, descricao: "Ver a fiscalização dos contratos em que está designado" },
    { codigo: P.fiscalizacaoEditar, descricao: "Registrar notas, glosas e documentos da fiscalização" },
    { codigo: P.receberDefinitivo, descricao: "Fazer o recebimento definitivo (só quem é gestor designado no contrato)" },
    { codigo: P.modeloGerenciar, descricao: "Cadastrar modelos de documentos e o guia do Contratos.gov.br" },
    { codigo: P.iaUsar, descricao: "Usar a IA na leitura de notas e na geração de documentos" },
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
      descricao: "Consulta os contratos e faz a fiscalização mensal dos contratos em que está designado.",
      permissoes: [P.ver, P.fiscalizacaoVer, P.fiscalizacaoEditar, P.receberDefinitivo, P.iaUsar],
    },
  ],
});
