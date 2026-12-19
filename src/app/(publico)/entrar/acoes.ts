"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/core/auth/config";

export interface EstadoLogin {
  erro?: string;
  email?: string;
}

const MENSAGENS: Record<string, string> = {
  credenciais: "E-mail ou senha não conferem. Confira e tente de novo.",
  bloqueado: "Muitas tentativas erradas. Espere 15 minutos e tente de novo, ou peça ao administrador para redefinir sua senha.",
  "dados-invalidos": "Informe um e-mail válido e a senha.",
};

function destinoSeguro(v: FormDataEntryValue | null): string {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/painel";
}

export async function entrarLocal(_: EstadoLogin, form: FormData): Promise<EstadoLogin> {
  const email = String(form.get("email") ?? "");
  try {
    await signIn("local", { email, senha: form.get("senha"), redirectTo: destinoSeguro(form.get("voltar")) });
    return {};
  } catch (e) {
    if (e instanceof AuthError) {
      const code = (e as AuthError & { code?: string }).code ?? "credenciais";
      return { erro: MENSAGENS[code] ?? MENSAGENS.credenciais, email };
    }
    throw e; // redirecionamento do Next
  }
}

export async function entrarGovBr(form: FormData) {
  await signIn("govbr", { redirectTo: destinoSeguro(form.get("voltar")) });
}
