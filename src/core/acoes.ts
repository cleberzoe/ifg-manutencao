import { z } from "zod";
import { headers } from "next/headers";

/** Resultado padrão das Server Actions de formulário. */
export interface EstadoForm {
  ok?: boolean;
  mensagem?: string;
  erro?: string;
  erros?: Record<string, string>;
}

export function errosDoZod(e: z.ZodError): Record<string, string> {
  const r: Record<string, string> = {};
  for (const i of e.issues) {
    const k = String(i.path[0] ?? "_");
    r[k] ??= i.message;
  }
  return r;
}

export function formParaObjeto(form: FormData): Record<string, string> {
  const o: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string") o[k] = v;
  return o;
}

export async function ipDaRequisicao(): Promise<string | null> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? null;
}

/** Campo de texto opcional: string vazia vira undefined. */
export const textoOpcional = z
  .string()
  .trim()
  .transform((v) => (v === "" ? undefined : v))
  .optional();
