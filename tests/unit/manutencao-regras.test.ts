import { describe, expect, it } from "vitest";
import {
  calcularPrazo, destinosPermitidos, horasDePrazo, podeAvaliar, podeReabrir, prioridadeInicial, situacaoPrazo,
  transicaoPermitida, validarMudanca, PRAZO_PADRAO_HORAS,
} from "@/modules/manutencao/regras";

const gestor = () => true;
const tecnico = (p: string) => ["manutencao.chamado.ver", "manutencao.chamado.atualizar"].includes(p);
const leitor = (p: string) => p === "manutencao.chamado.ver";

describe("ciclo de status", () => {
  it("segue o fluxo Recebido → Em triagem → Agendado → Em execução → Concluído", () => {
    expect(transicaoPermitida("RECEBIDO", "EM_TRIAGEM")).toBe(true);
    expect(transicaoPermitida("EM_TRIAGEM", "AGENDADO")).toBe(true);
    expect(transicaoPermitida("AGENDADO", "EM_EXECUCAO")).toBe(true);
    expect(transicaoPermitida("EM_EXECUCAO", "CONCLUIDO")).toBe(true);
  });
  it("não permite pular de encerrado para execução", () => {
    expect(transicaoPermitida("CONCLUIDO", "EM_EXECUCAO")).toBe(false);
    expect(transicaoPermitida("RECUSADO", "CONCLUIDO")).toBe(false);
  });
  it("técnico só executa, aguarda e conclui; leitor não muda nada", () => {
    expect(destinosPermitidos("EM_TRIAGEM", tecnico)).toEqual(["EM_EXECUCAO", "AGUARDANDO", "CONCLUIDO"]);
    expect(destinosPermitidos("EM_TRIAGEM", tecnico)).not.toContain("RECUSADO");
    expect(destinosPermitidos("RECEBIDO", leitor)).toEqual([]);
    expect(destinosPermitidos("RECEBIDO", gestor)).toContain("RECUSADO");
  });
  it("exige justificativa para recusar e protocolo para duplicado", () => {
    expect(validarMudanca({ de: "RECEBIDO", para: "RECUSADO" }, gestor)).toMatch(/justificativa/);
    expect(validarMudanca({ de: "RECEBIDO", para: "RECUSADO", justificativa: "Fora da competência" }, gestor)).toBeNull();
    expect(validarMudanca({ de: "RECEBIDO", para: "DUPLICADO", justificativa: "Mesmo problema" }, gestor)).toMatch(/protocolo/);
    expect(validarMudanca({ de: "EM_TRIAGEM", para: "AGENDADO" }, gestor)).toMatch(/data/);
    expect(validarMudanca({ de: "EM_TRIAGEM", para: "RECUSADO", justificativa: "x" }, tecnico)).toMatch(/papel/);
  });
});

describe("prazos", () => {
  const cfg = [
    { categoriaId: null, prioridade: "URGENTE" as const, horas: 6 },
    { categoriaId: "eletrica", prioridade: "URGENTE" as const, horas: 2 },
  ];
  it("usa o prazo da categoria, depois o padrão do banco, depois o do sistema", () => {
    expect(horasDePrazo("eletrica", "URGENTE", cfg)).toBe(2);
    expect(horasDePrazo("limpeza", "URGENTE", cfg)).toBe(6);
    expect(horasDePrazo("limpeza", "BAIXA", cfg)).toBe(PRAZO_PADRAO_HORAS.BAIXA);
  });
  it("classifica vencido, vencendo e no prazo", () => {
    const inicio = new Date("2027-03-01T08:00:00Z");
    const prazoEm = calcularPrazo(inicio, 72);
    const base = { status: "EM_TRIAGEM" as const, prazoEm, createdAt: inicio };
    expect(situacaoPrazo(base, new Date("2027-03-01T10:00:00Z"))).toBe("no-prazo");
    expect(situacaoPrazo(base, new Date("2027-03-03T20:00:00Z"))).toBe("vencendo");
    expect(situacaoPrazo(base, new Date("2027-03-04T09:00:00Z"))).toBe("vencido");
    expect(situacaoPrazo({ ...base, status: "CONCLUIDO" }, new Date("2027-03-09T09:00:00Z"))).toBe("encerrado");
  });
  it("aviso urgente entra como prioridade urgente", () => {
    expect(prioridadeInicial(true)).toBe("URGENTE");
    expect(prioridadeInicial(false)).toBe("MEDIA");
  });
});

describe("avaliação e reabertura", () => {
  const concluido = new Date("2027-03-01T12:00:00Z");
  it("reabre até 7 dias depois de concluído", () => {
    expect(podeReabrir({ status: "CONCLUIDO", concluidoEm: concluido }, new Date("2027-03-07T12:00:00Z"))).toBe(true);
    expect(podeReabrir({ status: "CONCLUIDO", concluidoEm: concluido }, new Date("2027-03-09T12:00:00Z"))).toBe(false);
    expect(podeReabrir({ status: "EM_EXECUCAO", concluidoEm: null })).toBe(false);
  });
  it("avalia só uma vez e só depois de concluído", () => {
    expect(podeAvaliar({ status: "CONCLUIDO", avaliado: false })).toBe(true);
    expect(podeAvaliar({ status: "CONCLUIDO", avaliado: true })).toBe(false);
    expect(podeAvaliar({ status: "AGENDADO", avaliado: false })).toBe(false);
  });
});

import { proximosStatus, validarMudancaSolicitacao } from "@/modules/manutencao/materiais";

describe("solicitação de materiais", () => {
  const servidor = (p: string) => p === "manutencao.material.solicitar";
  it("o solicitante envia; só a GEAD analisa e aprova", () => {
    expect(proximosStatus("RASCUNHO", { dono: true, pode: servidor })).toEqual(["ENVIADA"]);
    expect(proximosStatus("ENVIADA", { dono: true, pode: servidor })).toEqual(["RASCUNHO"]);
    expect(proximosStatus("ENVIADA", { dono: false, pode: gestor })).toEqual(["EM_ANALISE", "RECUSADA"]);
    expect(proximosStatus("EM_ANALISE", { dono: true, pode: servidor })).toEqual([]);
  });
  it("não envia sem itens e não recusa sem motivo", () => {
    expect(validarMudancaSolicitacao("RASCUNHO", "ENVIADA", { dono: true, pode: servidor, itens: 0 })).toMatch(/item/);
    expect(validarMudancaSolicitacao("EM_ANALISE", "RECUSADA", { dono: false, pode: gestor, itens: 2 })).toMatch(/motivo/);
    expect(validarMudancaSolicitacao("EM_ANALISE", "APROVADA", { dono: false, pode: gestor, itens: 2 })).toBeNull();
  });
});
