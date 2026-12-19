import { FileSignature } from "lucide-react";
import { definirModulo } from "@/core/modules/types";

/** Atas de Registro de Preços. Esqueleto: ainda sem tabelas nem telas. */
export default definirModulo({
  id: "atas",
  nome: "Atas de registro de preços",
  descricao: "Consulta de atas vigentes, itens e saldos, para pedir material direto de uma ata.",
  icone: FileSignature,
  ativoPorPadrao: false,
  emBreve: true,
  rotaBase: "/painel/atas",
  previsto: [
    "Cadastro das atas vigentes (próprias e de adesão), com vigência e fornecedor.",
    "Itens com CATMAT, valor unitário e saldo disponível.",
    "Ligação com as solicitações de material: o item pedido aponta para o item da ata (campo já reservado).",
    "Alerta de ata perto de vencer ou de saldo acabando.",
  ],
  menu: [],
  permissoes: [{ codigo: "atas.ata.ver", descricao: "Consultar atas e saldos" }],
  papeis: [],
});
