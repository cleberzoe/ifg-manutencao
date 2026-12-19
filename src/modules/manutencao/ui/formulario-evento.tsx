"use client";

import { useActionState } from "react";
import type { EstadoForm } from "@/core/acoes";
import { Aviso } from "@/ui/components/aviso";
import { Botao } from "@/ui/components/botao";
import { AreaTexto, Campo, Selecao } from "@/ui/components/campo";
import { criarEventoAcao } from "../acoes-agenda";

export function FormularioEvento({ locais, fornecedores }: { locais: { id: string; rotulo: string }[]; fornecedores: { id: string; nome: string }[] }) {
  const [estado, acao, pendente] = useActionState<EstadoForm, FormData>(criarEventoAcao, {});
  const e = estado.erros ?? {};
  return (
    <form action={acao} className="grid gap-4 sm:grid-cols-2" key={estado.ok ? Date.now() : "f"}>
      {estado.ok && <Aviso tipo="sucesso" className="sm:col-span-2">{estado.mensagem}</Aviso>}
      <Campo rotulo="Título" name="titulo" erro={e.titulo} placeholder="Ex.: Visita da empresa de elevadores" />
      <Selecao rotulo="Tipo" name="tipo" defaultValue="VISITA_TERCEIRO">
        <option value="VISITA_TERCEIRO">Visita de empresa terceirizada</option>
        <option value="INDISPONIBILIDADE">Espaço indisponível</option>
        <option value="OUTRO">Outro</option>
      </Selecao>
      <Campo rotulo="Início" name="inicio" type="datetime-local" erro={e.inicio} />
      <Campo rotulo="Fim" name="fim" type="datetime-local" erro={e.fim} />
      <Selecao rotulo="Local" name="localId" opcional>
        <option value="">Nenhum</option>
        {locais.map((l) => <option key={l.id} value={l.id}>{l.rotulo}</option>)}
      </Selecao>
      <Selecao rotulo="Empresa" name="fornecedorId" opcional>
        <option value="">Nenhuma</option>
        {fornecedores.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
      </Selecao>
      <div className="sm:col-span-2"><AreaTexto rotulo="Detalhes" name="descricao" opcional rows={2} /></div>
      <Botao type="submit" disabled={pendente} className="self-start">Incluir na agenda</Botao>
    </form>
  );
}
