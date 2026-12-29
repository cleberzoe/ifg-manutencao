import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { emailHabilitado, env } from "@/core/env";
import { Aviso } from "@/ui/components/aviso";
import { FormularioEsqueci } from "./formulario";

export const metadata: Metadata = { title: "Esqueci minha senha" };
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default function EsqueciSenha() {
  if (!env().AUTH_LOCAL_LOGIN) notFound();
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <div>
        <h1 className="text-[1.75rem] font-semibold tracking-tight">Esqueci minha senha</h1>
        <p className="mt-1 text-texto-suave">Informe o e-mail da sua conta. Vamos enviar um link para você criar uma nova senha.</p>
      </div>
      {emailHabilitado() ? (
        <FormularioEsqueci />
      ) : (
        <Aviso tipo="alerta">O envio de e-mails não está ativo. Peça ao administrador do sistema para gerar uma nova senha.</Aviso>
      )}
      <p>
        <Link href="/entrar">Voltar para o acesso da equipe</Link>
      </p>
    </div>
  );
}
