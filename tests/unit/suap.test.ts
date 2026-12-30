import { describe, expect, it } from "vitest";
import { arrumarCaixa, ErroSuap, lerLista, lerPessoa } from "@/core/servidores/suap";
import { siglaDosSetores, unidadePadrao } from "@/core/servidores/suap-copia";

describe("leitura dos dados do SUAP", () => {
  it("arruma nome em maiúsculas e mantém o que já tem minúsculas", () => {
    expect(arrumarCaixa("MARIA  DA SILVA D'ÁVILA E SÁ-LEÃO")).toBe("Maria da Silva D'Ávila e Sá-Leão");
    expect(arrumarCaixa("Ana de Souza")).toBe("Ana de Souza");
  });

  it("lê campos como texto ou como objeto e limpa o cargo", () => {
    expect(lerPessoa({ matricula: 1234567, nome: "ANA DIAS", campus: { sigla: "SEN", nome: "X" }, setor_suap: "GEAD/SEN", cargo: "ASSISTENTE EM ADMINISTRACAO (PCIFE) - 701200" })).toEqual({
      matricula: "1234567",
      nome: "Ana Dias",
      campus: "SEN",
      setor: "GEAD/SEN",
      cargo: "Assistente em Administracao",
      email: null,
    });
  });

  it("ignora estagiário e registro sem matrícula; usa o câmpus pedido quando falta", () => {
    expect(lerPessoa({ matricula: "1", nome: "A", campus: "SEN", categoria: "estagiario" })).toBeNull();
    expect(lerPessoa({ nome: "A", campus: "SEN" })).toBeNull();
    expect(lerPessoa({ matricula: "1", nome: "A" }, "SEN")?.campus).toBe("SEN");
  });

  it("aceita lista paginada ou simples e recusa o resto", () => {
    expect(lerLista({ results: [{}], next: "x" })).toEqual({ itens: [{}], temMais: true });
    expect(lerLista([{}]).temMais).toBe(false);
    expect(() => lerLista({ detail: "?" })).toThrow(ErroSuap);
  });

  it("acha Senador Canedo pelo nome, e a sigla configurada vale mais", () => {
    const u = [{ sigla: "REI", nome: "Reitoria" }, { sigla: "SEN", nome: "CÂMPUS SENADOR CANEDO" }];
    expect(unidadePadrao(u)?.sigla).toBe("SEN");
    expect(unidadePadrao(u, "rei")?.sigla).toBe("REI");
    expect(unidadePadrao(u.slice(0, 1))).toBeUndefined();
  });
});

describe("lista trazida pela extensão", () => {
  it("tira a sigla do câmpus do começo dos setores", () => {
    expect(siglaDosSetores(["SEN-GA", "SEN-CRA", "CP-SENADOR", ""])).toBe("SEN");
    expect(siglaDosSetores(["", "GEAD"])).toBeNull();
  });
  it("ignora aposentado e mantém quem está em atividade", () => {
    const p = { matricula: "1", nome: "A", campus: "SEN" };
    expect(lerPessoa({ ...p, situacao: "APOSENTADO - 02" })).toBeNull();
    expect(lerPessoa({ ...p, situacao: "ATIVO PERMANENTE - 01" })).not.toBeNull();
  });
});
