import { Handshake } from "lucide-react";
import { definirModulo } from "@/core/modules/types";

/** Contratos administrativos. Esqueleto: ainda sem tabelas nem telas. */
export default definirModulo({
  id: "contratos",
  nome: "Contratos",
  descricao: "Contratos de serviços contínuos (limpeza, vigilância, manutenção predial), fiscais e vigências.",
  icone: Handshake,
  ativoPorPadrao: false,
  emBreve: true,
  rotaBase: "/painel/contratos",
  previsto: [
    "Cadastro de contratos com fornecedor, objeto, vigência, valor e fiscais.",
    "Chamados atribuídos a uma terceirizada passam a apontar para o contrato (campo já reservado).",
    "Avisos de fim de vigência e de prazos de repactuação.",
    "Registro de ocorrências da fiscalização a partir dos chamados.",
  ],
  menu: [],
  permissoes: [{ codigo: "contratos.contrato.ver", descricao: "Consultar contratos" }],
  papeis: [],
});
