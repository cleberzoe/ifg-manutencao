import { Landmark } from "lucide-react";
import { definirModulo } from "@/core/modules/types";

/** Orçamento do câmpus. Esqueleto: ainda sem tabelas nem telas. */
export default definirModulo({
  id: "orcamento",
  nome: "Orçamento",
  descricao: "Acompanhamento do orçamento do câmpus por natureza de despesa e ação.",
  icone: Landmark,
  ativoPorPadrao: false,
  emBreve: true,
  rotaBase: "/painel/orcamento",
  previsto: [
    "Dotação, empenhado e liquidado por natureza de despesa.",
    "Solicitações de material aprovadas somadas por natureza de despesa (campo já reservado nos itens).",
    "Painel de execução do ano.",
  ],
  menu: [],
  permissoes: [{ codigo: "orcamento.painel.ver", descricao: "Consultar a execução orçamentária" }],
  papeis: [],
});
