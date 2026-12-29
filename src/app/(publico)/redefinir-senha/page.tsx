import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { linkValido } from "@/core/auth/redefinicao";
import { env } from "@/core/env";
import { Aviso } from "@/ui/components/aviso";
import { FormularioNovaSenha } from "./formulario";

// O endereço contém o código secreto: não vai para buscadores nem para outros sites
export const metadata: Metadata = { title: "Criar nova senha", robots: { index: false }, referrer: "no-referrer" };
// Lê as variáveis de ambiente, que podem não existir durante a publicação
export const dynamic = "force-dynamic";

export default async function RedefinirSenha({ searchParams }: PageProps<"/redefinir-senha">) {
  if (!env().AUTH_LOCAL_LOGIN) notFound();
  const { codigo } = await searchParams;
  const valido = typeof codigo === "string" && (await linkValido(codigo));
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <div>
        <h1 className="text-[1.75rem] font-semibold tracking-tight">Criar nova senha</h1>
        {valido && <p className="mt-1 text-texto-suave">Depois de salvar, entre de novo em todos os aparelhos com a nova senha.</p>}
      </div>
      {valido ? (
        <FormularioNovaSenha codigo={codigo} />
      ) : (
        <>
          <Aviso tipo="erro">Este link não vale mais. Ele dura 1 hora e só pode ser usado uma vez.</Aviso>
          <p>
            <Link href="/esqueci-senha">Pedir um novo link</Link>
          </p>
        </>
      )}
    </div>
  );
}
