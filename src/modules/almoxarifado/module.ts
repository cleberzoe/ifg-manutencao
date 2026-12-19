import { Warehouse } from "lucide-react";
import { definirModulo } from "@/core/modules/types";

/** Almoxarifado. Esqueleto: ainda sem tabelas nem telas. */
export default definirModulo({
  id: "almoxarifado",
  nome: "Almoxarifado",
  descricao: "Estoque de materiais de consumo, entradas, saídas e requisições.",
  icone: Warehouse,
  ativoPorPadrao: false,
  emBreve: true,
  rotaBase: "/painel/almoxarifado",
  previsto: [
    "Estoque por item, com CATMAT e ponto de reposição.",
    "Antes de comprar, a solicitação de material mostra o saldo em estoque (campo já reservado).",
    "Baixa de material usado em um chamado, registrada no histórico do chamado.",
  ],
  menu: [],
  permissoes: [{ codigo: "almoxarifado.estoque.ver", descricao: "Consultar o estoque" }],
  papeis: [],
});
