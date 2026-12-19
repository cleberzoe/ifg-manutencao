import { describe, expect, it } from "vitest";
import { decidirLimite, hashIp } from "@/core/limite";
import { conferirDesafio, gerarDesafio } from "@/core/captcha";

describe("antiabuso", () => {
  it("libera, pede verificação e bloqueia conforme o volume", () => {
    expect(decidirLimite(0)).toBe("livre");
    expect(decidirLimite(3)).toBe("verificar");
    expect(decidirLimite(10)).toBe("bloquear");
  });
  it("o hash do IP muda a cada dia e não contém o IP", () => {
    const a = hashIp("10.0.0.1", "2027-01-01");
    expect(a).not.toContain("10.0.0.1");
    expect(a).not.toBe(hashIp("10.0.0.1", "2027-01-02"));
    expect(hashIp(null)).toBeNull();
  });
  it("confere a resposta do desafio e recusa expirado", () => {
    const d = gerarDesafio(1_000);
    const [a, b] = d.pergunta.match(/\d+/g)!.map(Number);
    expect(conferirDesafio(d.token, String(a! + b!), 2_000)).toBe(true);
    expect(conferirDesafio(d.token, String(a! + b! + 1), 2_000)).toBe(false);
    expect(conferirDesafio(d.token, String(a! + b!), 1_000 + 11 * 60_000)).toBe(false);
  });
});
