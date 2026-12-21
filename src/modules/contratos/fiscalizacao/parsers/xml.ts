import { XMLParser } from "fast-xml-parser";
import { soDigitos } from "@/core/cnpj";

/** Campos de uma nota, como lidos do arquivo. Valores em centavos; datas "aaaa-mm-dd". */
export interface NotaExtraida {
  tipoInstrumento: "NFE" | "NFSE";
  numero: string;
  serie: string | null;
  chave: string | null;
  dataEmissao: string;
  cnpjEmitente: string;
  cnpjTomador: string | null;
  competencia: string | null; // "aaaa-mm"
  itens: { descricao: string; unidade: string | null; quantidade: string; valorUnitario: string; valorTotal: number }[];
  valorBruto: number;
  retencoes: { tipo: "INSS" | "IR" | "CSLL" | "PIS" | "COFINS" | "ISS"; valor: number }[];
  valorLiquido: number | null;
}

export class ErroLeituraXml extends Error {}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@",
  removeNSPrefix: true,
  parseTagValue: false, // tudo como texto: números e zeros à esquerda não mudam
  isArray: (nome) => nome === "det",
});

type No = Record<string, unknown>;
const no = (v: unknown): No => (v && typeof v === "object" ? (v as No) : {});
const texto = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null);

/** "1234.5" → 123450 centavos. */
function centavos(v: unknown): number {
  const t = texto(v);
  if (!t) return 0;
  const m = /^(-?\d+)(?:\.(\d{1,2})\d*)?$/.exec(t);
  if (!m) throw new ErroLeituraXml(`Valor inválido no XML: ${t}`);
  const c = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  return c;
}
const dia = (v: unknown) => texto(v)?.slice(0, 10) ?? null;
const mes = (v: unknown) => texto(v)?.slice(0, 7) ?? null;

function lerNfe(inf: No): NotaExtraida {
  const ide = no(inf.ide);
  const emit = no(inf.emit);
  const dest = no(inf.dest);
  const total = no(no(inf.total).ICMSTot);
  const ret = no(no(inf.total).retTrib);
  const dets = (inf.det as unknown[] | undefined) ?? [];
  const itens = dets.map((d) => {
    const p = no(no(d).prod);
    return {
      descricao: texto(p.xProd) ?? "Item",
      unidade: texto(p.uCom),
      quantidade: texto(p.qCom) ?? "1",
      valorUnitario: texto(p.vUnCom) ?? "0",
      valorTotal: centavos(p.vProd),
    };
  });
  const retencoes = (
    [
      ["INSS", ret.vRetPrev],
      ["IR", ret.vIRRF],
      ["CSLL", ret.vRetCSLL],
      ["PIS", ret.vRetPIS],
      ["COFINS", ret.vRetCOFINS],
    ] as const
  )
    .map(([tipo, v]) => ({ tipo, valor: centavos(v) }))
    .filter((r) => r.valor > 0);
  const chave = soDigitos(texto(inf["@Id"]) ?? "") || null;
  const dataEmissao = dia(ide.dhEmi) ?? dia(ide.dEmi);
  if (!dataEmissao) throw new ErroLeituraXml("O XML não tem a data de emissão.");
  return {
    tipoInstrumento: "NFE",
    numero: texto(ide.nNF) ?? "",
    serie: texto(ide.serie),
    chave,
    dataEmissao,
    cnpjEmitente: soDigitos(texto(emit.CNPJ) ?? ""),
    cnpjTomador: texto(dest.CNPJ) ? soDigitos(texto(dest.CNPJ)!) : null,
    competencia: dataEmissao.slice(0, 7),
    itens,
    // Valor faturado: soma dos produtos (o vNF já inclui frete, IPI etc.)
    valorBruto: centavos(total.vNF),
    retencoes,
    valorLiquido: null,
  };
}

function lerNfseNacional(inf: No): NotaExtraida {
  const dps = no(no(inf.DPS).infDPS);
  const prest = no(dps.prest);
  const toma = no(dps.toma);
  const serv = no(dps.serv);
  const valoresDps = no(dps.valores);
  const trib = no(valoresDps.trib);
  const fed = no(trib.tribFed);
  const pc = no(fed.piscofins);
  const mun = no(trib.tribMun);
  const valoresNfse = no(inf.valores);
  const bruto = centavos(no(valoresDps.vServPrest).vServ);
  const descricao = texto(no(serv.cServ).xDescServ) ?? "Serviço prestado";
  const retencoes: NotaExtraida["retencoes"] = [];
  const add = (tipo: NotaExtraida["retencoes"][number]["tipo"], v: unknown) => {
    const c = centavos(v);
    if (c > 0) retencoes.push({ tipo, valor: c });
  };
  add("INSS", fed.vRetCP);
  add("IR", fed.vRetIRRF);
  add("CSLL", fed.vRetCSLL);
  // PIS/COFINS só entram como retenção quando o tipo indica retenção (1 = retido)
  if (texto(pc.tpRetPisCofins) === "1") {
    add("PIS", pc.vPis);
    add("COFINS", pc.vCofins);
  }
  // ISS retido pelo tomador (2) ou intermediário (3)
  if (["2", "3"].includes(texto(mun.tpRetISSQN) ?? "")) add("ISS", valoresNfse.vISSQN);
  const dataEmissao = dia(dps.dhEmi) ?? dia(inf.dhProc);
  if (!dataEmissao) throw new ErroLeituraXml("O XML não tem a data de emissão.");
  const chave = soDigitos(texto(inf["@Id"]) ?? "") || null;
  return {
    tipoInstrumento: "NFSE",
    numero: texto(inf.nNFSe) ?? texto(dps.nDPS) ?? "",
    serie: texto(dps.serie),
    chave,
    dataEmissao,
    cnpjEmitente: soDigitos(texto(no(inf.emit).CNPJ) ?? texto(prest.CNPJ) ?? ""),
    cnpjTomador: texto(toma.CNPJ) ? soDigitos(texto(toma.CNPJ)!) : null,
    competencia: mes(dps.dCompet),
    itens: [{ descricao, unidade: "SV", quantidade: "1", valorUnitario: (bruto / 100).toFixed(2), valorTotal: bruto }],
    valorBruto: bruto,
    retencoes,
    valorLiquido: texto(valoresNfse.vLiq) ? centavos(valoresNfse.vLiq) : null,
  };
}

/** Lê um XML de NF-e (modelo 55) ou de NFS-e do padrão nacional. Sem IA: leitura determinística. */
export function lerXmlNota(xml: string): NotaExtraida {
  let raiz: No;
  try {
    raiz = no(parser.parse(xml));
  } catch {
    throw new ErroLeituraXml("Não consegui ler este arquivo XML. Confira se é o XML da nota.");
  }
  const nfe = no(no(raiz.nfeProc).NFe).infNFe ?? no(raiz.NFe).infNFe;
  if (nfe) return lerNfe(no(nfe));
  const nfse = no(raiz.NFSe).infNFSe;
  if (nfse) return lerNfseNacional(no(nfse));
  throw new ErroLeituraXml("O XML não é de NF-e nem de NFS-e do padrão nacional. Preencha os campos à mão.");
}
