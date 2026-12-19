import { describe, expect, it } from "vitest";
import { cpfValido, hashCpf, mascararCpf, normalizarCpf } from "@/core/cpf";

describe("CPF", () => {
  it("valida dígitos verificadores", () => {
    expect(cpfValido("123.456.789-09")).toBe(true);
    expect(cpfValido("123.456.789-00")).toBe(false);
    expect(cpfValido("111.111.111-11")).toBe(false);
    expect(cpfValido("123")).toBe(false);
  });
  it("mascara no padrão LGPD", () => {
    expect(mascararCpf("12345678909")).toBe("***.456.789-**");
  });
  it("hash é estável, depende do pepper e ignora a pontuação", () => {
    expect(hashCpf("123.456.789-09", "p1")).toBe(hashCpf("12345678909", "p1"));
    expect(hashCpf("12345678909", "p1")).not.toBe(hashCpf("12345678909", "p2"));
    expect(hashCpf("12345678909", "p1")).not.toContain("12345678909");
    expect(normalizarCpf("123.456.789-09")).toBe("12345678909");
  });
});
