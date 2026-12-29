import { describe, expect, it } from "vitest";
import { hashToken, mensagemRedefinicao } from "@/core/auth/redefinicao";

describe("e-mail de redefinição de senha", () => {
  const link = "https://exemplo.test/redefinir-senha?codigo=abc";
  it("leva o link no texto e no HTML", () => {
    const m = mensagemRedefinicao("Ana", "ana@ifg.edu.br", link);
    expect(m.para).toBe("ana@ifg.edu.br");
    expect(m.texto).toContain(link);
    expect(m.html).toContain(`href="${link}"`);
  });
  it("não deixa o nome cadastrado virar HTML", () => {
    expect(mensagemRedefinicao('<img src="x">', "a@b.c", link).html).not.toContain("<img");
  });
  it("o hash guardado não revela o código", () => {
    expect(hashToken("abc")).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken("abc")).not.toBe(hashToken("abd"));
  });
});
