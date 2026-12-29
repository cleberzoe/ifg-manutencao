"use client";

import { useAcao } from "@/ui/usar-acao";
import { Botao } from "@/ui/components/botao";
import { Campo } from "@/ui/components/campo";
import { Aviso } from "@/ui/components/aviso";
import type { EstadoForm } from "@/core/acoes";
import { pedirLinkAcao } from "./acoes";

export function FormularioEsqueci() {
  const [estado, enviar, pendente] = useAcao<EstadoForm>(pedirLinkAcao, {});
  return (
    <form onSubmit={enviar} className="flex flex-col gap-4" noValidate>
      {estado.ok && (
        <Aviso tipo="sucesso" titulo="Confira o seu e-mail">
          <p>
            Se o endereço informado tiver uma conta, o link chega em alguns minutos e vale por 1 hora. Não chegou? Veja a caixa de spam ou peça ao
            administrador do sistema.
          </p>
        </Aviso>
      )}
      {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <Campo rotulo="E-mail" name="email" type="email" autoComplete="username" required erro={estado.erros?.email} />
      <Botao type="submit" disabled={pendente} tamanho="lg">
        {pendente ? "Enviando…" : "Enviar link"}
      </Botao>
    </form>
  );
}
