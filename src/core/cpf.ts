import { createHmac } from "node:crypto";

/** Remove tudo que não é dígito. */
export function normalizarCpf(cpf: string): string {
  return cpf.replace(/\D/g, "");
}

/** Valida os dígitos verificadores do CPF. */
export function cpfValido(entrada: string): boolean {
  const cpf = normalizarCpf(entrada);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const dig = cpf.split("").map(Number);
  const calc = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += dig[i]! * (n + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === dig[9] && calc(10) === dig[10];
}

/**
 * Hash do CPF para guardar em repouso e cruzar com o gov.br.
 * HMAC-SHA256 com "pepper" secreto: sem a chave, não dá para testar CPFs por força bruta.
 */
export function hashCpf(cpf: string, pepper = process.env.CPF_PEPPER ?? ""): string {
  if (!pepper) throw new Error("CPF_PEPPER não configurado");
  return createHmac("sha256", pepper).update(normalizarCpf(cpf)).digest("hex");
}

/** Máscara LGPD: ***.456.789-** */
export function mascararCpf(cpf: string): string {
  const c = normalizarCpf(cpf).padStart(11, "0");
  return `***.${c.slice(3, 6)}.${c.slice(6, 9)}-**`;
}
