import { describe, expect, it } from "vitest";
import { achatarArvore, montarArvore, normalizarCodigo, paiPermitido, planejarCopia, sugerirCodigo } from "@/core/locais/servico";
import type { Local } from "@/generated/prisma/client";

const l = (id: string, nome: string, paiId: string | null, tipo: Local["tipo"], ordem = 0): Local => ({
  id, nome, paiId, tipo, ordem, codigo: id, descricao: null, fotoAnexoId: null, responsavelId: null, ativo: true,
  createdAt: new Date(), updatedAt: new Date(), createdById: null,
});

describe("locais", () => {
  it("normaliza o código curto", () => {
    expect(normalizarCodigo(" b-t lab 2 ")).toBe("B-T-LAB-2");
    expect(normalizarCodigo("Área--Externa")).toBe("AREA-EXTERNA");
  });
  it("hierarquia permitida", () => {
    expect(paiPermitido("BLOCO", null)).toBe(true);
    expect(paiPermitido("PAVIMENTO", "BLOCO")).toBe(true);
    expect(paiPermitido("PAVIMENTO", null)).toBe(false);
    expect(paiPermitido("AMBIENTE", "PAVIMENTO")).toBe(true);
    expect(paiPermitido("BLOCO", "BLOCO")).toBe(false);
  });
  it("monta a árvore com caminho e ordem", () => {
    const arv = montarArvore([
      l("lab", "Lab 2", "t", "AMBIENTE"),
      l("b", "Bloco B", null, "BLOCO", 2),
      l("a", "Bloco A", null, "BLOCO", 1),
      l("t", "Térreo", "b", "PAVIMENTO"),
    ]);
    expect(arv.map((n) => n.nome)).toEqual(["Bloco A", "Bloco B"]);
    const plano = achatarArvore(arv);
    const lab = plano.find((n) => n.id === "lab")!;
    expect(lab.caminho).toBe("Bloco B › Térreo › Lab 2");
    expect(lab.nivel).toBe(2);
  });
});

describe("duplicar locais", () => {
  it("sugere código livre", () => {
    expect(sugerirCodigo("B-T-LAB1", new Set(["B-T-LAB1", "B-T-LAB2"]))).toBe("B-T-LAB3");
    expect(sugerirCodigo("BLOCO-B", new Set(["BLOCO-B"]))).toBe("BLOCO-B-2");
    expect(sugerirCodigo("ABCDEFGHIJKLMNOPQRST", new Set()).length).toBeLessThanOrEqual(20);
  });
  it("planeja a cópia com os locais de dentro", () => {
    const raiz = { id: "b", codigo: "B" };
    const dentro = [
      { id: "t", codigo: "B-T", nome: "Térreo", paiId: "b" },
      { id: "lab", codigo: "B-T-LAB1", nome: "Lab 1", paiId: "t" },
      { id: "x", codigo: "OUTRO", nome: "Sala", paiId: "t" },
    ];
    const plano = planejarCopia(raiz, dentro, { nome: "Bloco C", codigo: "C" }, new Set(["B", "B-T", "B-T-LAB1", "OUTRO"]));
    expect(plano.map((p) => [p.codigo, p.paiOrigemId])).toEqual([
      ["C", null],
      ["C-T", "b"],
      ["C-T-LAB1", "t"],
      ["OUTRO-2", "t"],
    ]);
    expect(new Set(plano.map((p) => p.codigo)).size).toBe(4);
  });
});
