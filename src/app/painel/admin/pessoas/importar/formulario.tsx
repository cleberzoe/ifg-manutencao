"use client";

import { useActionState } from "react";
import { Botao } from "@/ui/components/botao";
import { Aviso } from "@/ui/components/aviso";
import type { EstadoForm } from "@/core/acoes";
import { importarCsvAcao } from "../acoes";

export function FormularioImportar() {
  const [estado, acao, pendente] = useActionState<EstadoForm, FormData>(importarCsvAcao, {});
  return (
    <form action={acao} className="flex max-w-xl flex-col gap-4">
      {estado.ok && <Aviso tipo="sucesso">{estado.mensagem}</Aviso>}
      {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <div className="flex flex-col gap-1">
        <label htmlFor="arquivo" className="font-semibold">Arquivo CSV</label>
        <input id="arquivo" name="arquivo" type="file" accept=".csv,text/csv" className="min-h-11" />
      </div>
      <Botao type="submit" disabled={pendente} className="self-start">
        {pendente ? "Importando…" : "Importar servidores"}
      </Botao>
    </form>
  );
}
