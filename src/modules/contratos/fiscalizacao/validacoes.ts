import { cnpjValido, soDigitos } from "@/core/cnpj";

/** Dígito verificador da chave de acesso da NF-e (44 dígitos, módulo 11). */
export function chaveNfeValida(chave: string): boolean {
  const c = soDigitos(chave);
  if (c.length !== 44) return false;
  let soma = 0;
  let peso = 2;
  for (let i = 42; i >= 0; i--) {
    soma += Number(c[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const resto = soma % 11;
  const dv = resto < 2 ? 0 : 11 - resto;
  return dv === Number(c[43]);
}

export interface Divergencia {
  campo: string;
  mensagem: string;
  /** "erro" impede confirmar; "alerta" pede atenção, mas deixa seguir. */
  nivel: "erro" | "alerta";
}

export interface DadosConferencia {
  tipoInstrumento: string;
  chave?: string | null;
  cnpjEmitente: string;
  cnpjTomador?: string | null;
  competencia?: string | null;
  dataEmissao: Date;
  valorBruto: number;
  itens: { valorTotal: number; contratoItemId?: string | null }[];
}

export interface ContextoConferencia {
  cnpjFornecedor?: string | null;
  cnpjsTomador: string[]; // CNPJs do IFG aceitos
  vigenciaInicio: Date;
  vigenciaFim: Date;
  competenciasFiscalizacao: string[];
  duplicada?: { numero: string; contrato: string } | null;
  contratoTemItens: boolean;
}

/** Conferências feitas no código depois da leitura da nota (XML, IA ou digitação). */
export function conferirNota(n: DadosConferencia, ctx: ContextoConferencia): Divergencia[] {
  const r: Divergencia[] = [];
  if (n.tipoInstrumento === "NFE") {
    if (!n.chave) r.push({ campo: "chave", nivel: "erro", mensagem: "Nota de material precisa da chave de acesso (44 dígitos)." });
    else if (!chaveNfeValida(n.chave)) r.push({ campo: "chave", nivel: "erro", mensagem: "Chave de acesso inválida: confira os 44 números." });
  }
  const emit = soDigitos(n.cnpjEmitente);
  if (!cnpjValido(emit)) r.push({ campo: "cnpjEmitente", nivel: "erro", mensagem: "CNPJ do emitente inválido." });
  else if (ctx.cnpjFornecedor && emit !== soDigitos(ctx.cnpjFornecedor))
    r.push({ campo: "cnpjEmitente", nivel: "erro", mensagem: "O CNPJ do emitente é diferente do CNPJ da empresa contratada. Confira se a nota é deste contrato." });
  if (n.cnpjTomador && ctx.cnpjsTomador.length && !ctx.cnpjsTomador.includes(soDigitos(n.cnpjTomador)))
    r.push({ campo: "cnpjTomador", nivel: "alerta", mensagem: "O tomador não é o CNPJ do IFG cadastrado. Confira o destinatário da nota." });
  if (n.itens.length) {
    const soma = n.itens.reduce((s, i) => s + i.valorTotal, 0);
    if (soma !== n.valorBruto)
      r.push({ campo: "valorBruto", nivel: "erro", mensagem: `A soma dos itens (${(soma / 100).toFixed(2).replace(".", ",")}) é diferente do valor bruto. Corrija um dos dois.` });
    if (ctx.contratoTemItens && n.itens.some((i) => !i.contratoItemId))
      r.push({ campo: "itens", nivel: "alerta", mensagem: "Associe cada item da nota a um item do contrato (é o que se escolhe na aba Itens do Contratos.gov.br)." });
  } else {
    r.push({ campo: "itens", nivel: "alerta", mensagem: "A nota não tem itens. Inclua pelo menos um para o lançamento no Contratos.gov.br." });
  }
  if (n.competencia) {
    const [a, m] = n.competencia.split("-").map(Number);
    const inicioMes = new Date(Date.UTC(a!, m! - 1, 1));
    const fimMes = new Date(Date.UTC(a!, m!, 0));
    if (fimMes < ctx.vigenciaInicio || inicioMes > ctx.vigenciaFim)
      r.push({ campo: "competencia", nivel: "erro", mensagem: "A competência está fora da vigência do contrato." });
    if (ctx.competenciasFiscalizacao.length && !ctx.competenciasFiscalizacao.includes(n.competencia))
      r.push({ campo: "competencia", nivel: "alerta", mensagem: "A competência da nota não é um dos meses desta fiscalização." });
  }
  if (ctx.duplicada)
    r.push({ campo: "numero", nivel: "erro", mensagem: `Esta nota (nº ${ctx.duplicada.numero}) já foi registrada no contrato ${ctx.duplicada.contrato}.` });
  return r;
}
