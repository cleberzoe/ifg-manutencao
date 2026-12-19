import { describe, expect, it } from "vitest";
import { permissaoCasa, temPermissao, nivelAtende, type SujeitoRbac } from "@/core/auth/rbac";

const gestorMan = { codigo: "manutencao:gestor", modulo: "manutencao", permissoes: ["manutencao.*"], nivelMinimo: "PRATA" as const };
const leitorContratos = { codigo: "contratos:leitor", modulo: "contratos", permissoes: ["contratos.contrato.ver"], nivelMinimo: "BRONZE" as const };
const tecnico = {
  codigo: "manutencao:tecnico",
  modulo: "manutencao",
  permissoes: ["manutencao.chamado.ver", "manutencao.chamado.atualizar"],
  nivelMinimo: "PRATA" as const,
};

describe("curingas de permissão", () => {
  it("casa exato, curinga de módulo e curinga total", () => {
    expect(permissaoCasa("manutencao.chamado.ver", "manutencao.chamado.ver")).toBe(true);
    expect(permissaoCasa("manutencao.*", "manutencao.chamado.ver")).toBe(true);
    expect(permissaoCasa("*", "contratos.x")).toBe(true);
    expect(permissaoCasa("manutencao.*", "manutencaox.chamado")).toBe(false);
    expect(permissaoCasa("manutencao.chamado.ver", "manutencao.chamado.triar")).toBe(false);
  });
});

describe("níveis gov.br", () => {
  it("prata e ouro atendem prata; bronze não", () => {
    expect(nivelAtende("OURO", "PRATA")).toBe(true);
    expect(nivelAtende("PRATA", "PRATA")).toBe(true);
    expect(nivelAtende("BRONZE", "PRATA")).toBe(false);
    expect(nivelAtende("LOCAL", "PRATA")).toBe(true);
  });
});

describe("temPermissao", () => {
  const base: SujeitoRbac = { nivel: "OURO", papeis: [gestorMan, leitorContratos], modulosAtivos: ["manutencao", "contratos"] };

  it("gestor em Manutenções e só leitor em Contratos", () => {
    expect(temPermissao(base, "manutencao.chamado.triar")).toBe(true);
    expect(temPermissao(base, "contratos.contrato.ver")).toBe(true);
    expect(temPermissao(base, "contratos.contrato.editar")).toBe(false);
  });

  it("papel de um módulo não vale em outro, mesmo com curinga", () => {
    const s: SujeitoRbac = { ...base, papeis: [{ ...gestorMan, permissoes: ["*"] }] };
    expect(temPermissao(s, "contratos.contrato.ver")).toBe(false);
  });

  it("módulo desativado bloqueia tudo dele", () => {
    expect(temPermissao({ ...base, modulosAtivos: ["contratos"] }, "manutencao.chamado.ver")).toBe(false);
  });

  it("conta bronze não exerce papel de equipe", () => {
    expect(temPermissao({ ...base, nivel: "BRONZE" }, "manutencao.chamado.ver")).toBe(false);
    expect(temPermissao({ ...base, nivel: "BRONZE" }, "contratos.contrato.ver")).toBe(true);
  });

  it("técnico não tria nem recusa chamados", () => {
    const s: SujeitoRbac = { nivel: "PRATA", papeis: [tecnico], modulosAtivos: ["manutencao"] };
    expect(temPermissao(s, "manutencao.chamado.atualizar")).toBe(true);
    expect(temPermissao(s, "manutencao.chamado.triar")).toBe(false);
    expect(temPermissao(s, "core.usuario.gerenciar")).toBe(false);
  });

  it("admin do core vale para permissões core em qualquer situação", () => {
    const s: SujeitoRbac = {
      nivel: "PRATA",
      papeis: [{ codigo: "core:admin", modulo: "core", permissoes: ["core.*"], nivelMinimo: "PRATA" }],
      modulosAtivos: [],
    };
    expect(temPermissao(s, "core.local.gerenciar")).toBe(true);
    expect(temPermissao(s, "manutencao.chamado.ver")).toBe(false);
  });
});
