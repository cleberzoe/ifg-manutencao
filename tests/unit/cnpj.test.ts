import { describe, expect, it } from "vitest";
import { cnpjValido, formatarCnpj } from "@/core/cnpj";

describe("cnpj", () => {
  it("valida dígitos verificadores", () => {
    expect(cnpjValido("11.222.333/0001-81")).toBe(true);
    expect(cnpjValido("11222333000181")).toBe(true);
    expect(cnpjValido("11.222.333/0001-82")).toBe(false);
    expect(cnpjValido("00000000000000")).toBe(false);
    expect(cnpjValido("123")).toBe(false);
  });
  it("formata", () => expect(formatarCnpj("11222333000181")).toBe("11.222.333/0001-81"));
});
