import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

/**
 * Verificação discreta, usada só quando há suspeita de abuso: uma conta
 * simples, assinada pelo servidor (sem serviço externo, acessível a leitores de tela).
 */
const VALIDADE_MS = 10 * 60_000;

function assinar(texto: string) {
  return createHmac("sha256", process.env.AUTH_SECRET ?? "dev").update(texto).digest("hex");
}

export function gerarDesafio(agora = Date.now()) {
  const a = randomInt(2, 10);
  const b = randomInt(2, 10);
  const expira = agora + VALIDADE_MS;
  const token = `${expira}.${assinar(`${a + b}:${expira}`)}`;
  return { pergunta: `Quanto é ${a} mais ${b}?`, token };
}

export function conferirDesafio(token: string | null | undefined, resposta: string | null | undefined, agora = Date.now()): boolean {
  if (!token || !resposta) return false;
  const [exp, assinatura] = token.split(".");
  const expira = Number(exp);
  if (!assinatura || !Number.isFinite(expira) || expira < agora) return false;
  const esperado = Buffer.from(assinar(`${resposta.trim()}:${expira}`));
  const recebido = Buffer.from(assinatura);
  return esperado.length === recebido.length && timingSafeEqual(esperado, recebido);
}
