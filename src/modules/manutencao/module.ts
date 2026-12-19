import { Wrench, Inbox, KanbanSquare, CalendarDays, Package, BarChart3, QrCode, Tags, Repeat } from "lucide-react";
import { definirModulo } from "@/core/modules/types";

export const P = {
  chamadoVer: "manutencao.chamado.ver",
  chamadoAtualizar: "manutencao.chamado.atualizar",
  chamadoTriar: "manutencao.chamado.triar",
  meusAvisos: "manutencao.aviso.meus",
  agendaVer: "manutencao.agenda.ver",
  agendaGerenciar: "manutencao.agenda.gerenciar",
  osExecutar: "manutencao.os.executar",
  materialSolicitar: "manutencao.material.solicitar",
  materialAprovar: "manutencao.material.aprovar",
  relatorioVer: "manutencao.relatorio.ver",
  configurar: "manutencao.config.gerenciar",
} as const;

export default definirModulo({
  id: "manutencao",
  nome: "Manutenções",
  descricao: "Avisos da comunidade, chamados, agenda, serviços preventivos e materiais.",
  icone: Wrench,
  ativoPorPadrao: true,
  rotaBase: "/painel/manutencao",
  menu: [
    { rotulo: "Painel", href: "/painel/manutencao", icone: BarChart3, permissao: P.chamadoVer },
    { rotulo: "Chamados", href: "/painel/manutencao/chamados", icone: Inbox, permissao: P.chamadoVer },
    { rotulo: "Quadro", href: "/painel/manutencao/quadro", icone: KanbanSquare, permissao: P.chamadoVer },
    { rotulo: "Meus avisos", href: "/painel/manutencao/meus-avisos", icone: Inbox, permissao: P.meusAvisos },
    { rotulo: "Agenda", href: "/painel/manutencao/agenda", icone: CalendarDays, permissao: P.agendaVer },
    { rotulo: "Serviços preventivos", href: "/painel/manutencao/servicos", icone: Repeat, permissao: P.agendaGerenciar },
    { rotulo: "Materiais", href: "/painel/manutencao/materiais", icone: Package, permissao: P.materialSolicitar },
    { rotulo: "QR codes e placas", href: "/painel/manutencao/qrcodes", icone: QrCode, permissao: P.configurar },
    { rotulo: "Categorias e prazos", href: "/painel/manutencao/categorias", icone: Tags, permissao: P.configurar },
  ],
  permissoes: [
    { codigo: P.chamadoVer, descricao: "Ver a fila de chamados" },
    { codigo: P.chamadoAtualizar, descricao: "Atualizar status e registrar serviço executado" },
    { codigo: P.chamadoTriar, descricao: "Triar, priorizar, atribuir e recusar chamados" },
    { codigo: P.meusAvisos, descricao: "Ver o histórico dos próprios avisos" },
    { codigo: P.agendaVer, descricao: "Ver a agenda" },
    { codigo: P.agendaGerenciar, descricao: "Agendar e cadastrar serviços preventivos" },
    { codigo: P.osExecutar, descricao: "Executar ordens de serviço e checklists" },
    { codigo: P.materialSolicitar, descricao: "Solicitar aquisição de materiais" },
    { codigo: P.materialAprovar, descricao: "Analisar e aprovar solicitações de materiais" },
    { codigo: P.relatorioVer, descricao: "Ver painéis e exportar relatórios" },
    { codigo: P.configurar, descricao: "Categorias, prazos, QR codes e placas" },
  ],
  papeis: [
    {
      codigo: "servidor",
      nome: "Servidor",
      descricao: "Todo servidor cadastrado: acompanha seus avisos, solicita materiais e vê a agenda.",
      permissoes: [P.meusAvisos, P.materialSolicitar, P.agendaVer],
      padraoServidor: true,
    },
    {
      codigo: "tecnico",
      nome: "Técnico de manutenção",
      descricao: "Vê a fila, recebe atribuições, atualiza status e registra o serviço executado.",
      permissoes: [P.chamadoVer, P.chamadoAtualizar, P.agendaVer, P.osExecutar, P.materialSolicitar, P.meusAvisos],
      nivelMinimo: "PRATA",
    },
    {
      codigo: "gestor",
      nome: "Gestor da GEAD",
      descricao: "Tria, prioriza, atribui, agenda, aprova materiais e vê os painéis.",
      permissoes: ["manutencao.*"],
      nivelMinimo: "PRATA",
    },
    {
      codigo: "leitor",
      nome: "Leitor",
      descricao: "Consulta chamados, agenda e relatórios, sem alterar nada.",
      permissoes: [P.chamadoVer, P.agendaVer, P.relatorioVer],
    },
  ],
});
