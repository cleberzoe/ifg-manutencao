import Papa from "papaparse";
import { cpfValido, hashCpf, mascararCpf, normalizarCpf } from "@/core/cpf";

/** Dados de um servidor vindos de uma fonte externa. */
export interface RegistroServidor {
  cpf?: string;
  nome: string;
  siape?: string;
  email?: string;
  setor?: string; // sigla
  cargo?: string;
}

/**
 * Fonte de importação em lote do cadastro de servidores. Hoje: CSV.
 * A busca de uma pessoa por vez no SUAP fica em suap.ts e suap-copia.ts.
 */
export interface ServidorDirectory {
  nome: string;
  listar(): Promise<RegistroServidor[]>;
}

export interface LinhaInvalida {
  linha: number;
  motivo: string;
}

/** Lê CSV com colunas cpf;nome;siape;email;setor;cargo (vírgula ou ponto e vírgula). */
export class CsvServidorDirectory implements ServidorDirectory {
  nome = "Planilha CSV";
  invalidas: LinhaInvalida[] = [];

  constructor(private conteudo: string) {}

  async listar(): Promise<RegistroServidor[]> {
    const r = Papa.parse<Record<string, string>>(this.conteudo.replace(/^\uFEFF/, ""), {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) =>
        h
          .trim()
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, ""),
    });
    const lista: RegistroServidor[] = [];
    r.data.forEach((l, i) => {
      const linha = i + 2;
      const nome = l.nome?.trim();
      if (!nome) return this.invalidas.push({ linha, motivo: "Sem nome" });
      const cpf = l.cpf?.trim();
      if (cpf && !cpfValido(cpf)) return this.invalidas.push({ linha, motivo: "CPF inválido" });
      lista.push({
        nome,
        cpf: cpf || undefined,
        siape: l.siape?.trim() || undefined,
        email: l.email?.trim().toLowerCase() || undefined,
        setor: l.setor?.trim().toUpperCase() || undefined,
        cargo: l.cargo?.trim() || undefined,
      });
    });
    return lista;
  }
}

/** Campos de CPF protegidos para gravar no banco (nunca em claro). */
export function protegerCpf(cpf?: string | null) {
  if (!cpf) return { cpfHash: null, cpfMascarado: null };
  const c = normalizarCpf(cpf);
  return { cpfHash: hashCpf(c), cpfMascarado: mascararCpf(c) };
}
