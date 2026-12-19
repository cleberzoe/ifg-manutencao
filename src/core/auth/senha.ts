import bcrypt from "bcryptjs";

export const SENHA_MINIMA = 10;

export function validarForcaSenha(senha: string): string | null {
  if (senha.length < SENHA_MINIMA) return `A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.`;
  if (!/[A-Za-z]/.test(senha) || !/\d/.test(senha)) return "Use letras e números na senha.";
  return null;
}

export const gerarHashSenha = (senha: string) => bcrypt.hash(senha, 12);
export const conferirSenha = (senha: string, hash: string) => bcrypt.compare(senha, hash);

/** Senha provisória legível (sem caracteres ambíguos). */
export function senhaProvisoria(): string {
  const alfabeto = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  for (;;) {
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    const s = Array.from(bytes, (b) => alfabeto[b % alfabeto.length]).join("");
    if (!validarForcaSenha(s)) return s;
  }
}
