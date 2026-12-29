import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { emailHabilitado, env, govbrHabilitado } from "@/core/env";
import { usuarioAtual } from "@/core/auth/sessao";
import { Aviso } from "@/ui/components/aviso";
import { Botao } from "@/ui/components/botao";
import { FormularioLocal } from "./formulario";
import { entrarGovBr } from "./acoes";

export const metadata: Metadata = { title: "Acesso da equipe" };

const ERROS: Record<string, string> = {
  "nao-servidor":
    "Seu CPF não está no cadastro de servidores do câmpus. Para avisar um problema não é preciso entrar. Se você é servidor, procure a Gerência de Administração.",
  Configuration: "O login está com um problema de configuração. Avise a Gerência de Administração.",
};

export default async function Entrar({ searchParams }: PageProps<"/entrar">) {
  const sp = await searchParams;
  const voltar = typeof sp.voltar === "string" ? sp.voltar : "/painel";
  if (await usuarioAtual()) redirect(voltar);
  const erro = typeof sp.erro === "string" ? (ERROS[sp.erro] ?? "Não foi possível entrar. Tente de novo.") : null;
  const govbr = govbrHabilitado();
  const local = env().AUTH_LOCAL_LOGIN;

  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <div>
        <h1 className="text-[1.75rem] font-semibold tracking-tight">Acesso da equipe</h1>
        <p className="mt-1 text-texto-suave">Para servidores do câmpus. Para avisar um problema, não é preciso entrar.</p>
      </div>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {sp.redefinida && <Aviso tipo="sucesso">Senha alterada. Entre com a nova senha.</Aviso>}
      {sp.instalado && <Aviso tipo="sucesso">Administrador criado. Entre com o e-mail e a senha que você acabou de definir.</Aviso>}
      {govbr && (
        <form action={entrarGovBr}>
          <input type="hidden" name="voltar" value={voltar} />
          <Botao type="submit" tamanho="lg" className="w-full bg-[#1351B4] text-white hover:bg-[#0c326f]">
            Entrar com gov.br
          </Botao>
        </form>
      )}
      {govbr && local && <p className="text-center text-sm text-texto-suave">ou</p>}
      {local && <FormularioLocal voltar={voltar} />}
      {!govbr && !local && <Aviso tipo="alerta">Nenhuma forma de login está ativa. Avise o administrador do sistema.</Aviso>}
      {local &&
        (emailHabilitado() ? (
          <p>
            <Link href="/esqueci-senha">Esqueci minha senha</Link>
          </p>
        ) : (
          <p className="text-sm text-texto-suave">Esqueceu a senha? Peça ao administrador do sistema para gerar uma nova.</p>
        ))}
    </div>
  );
}
