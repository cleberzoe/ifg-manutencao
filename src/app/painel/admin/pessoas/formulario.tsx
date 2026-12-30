"use client";

import { useAcao } from "@/ui/usar-acao";
import { Botao, BotaoLink } from "@/ui/components/botao";
import { Campo, Selecao } from "@/ui/components/campo";
import { Aviso } from "@/ui/components/aviso";
import { salvarPessoaAcao, redefinirSenhaAcao, type EstadoPessoa } from "./acoes";

export interface GrupoPapeis {
  modulo: string;
  nome: string;
  papeis: { codigo: string; nome: string; descricao: string }[];
}

export interface DadosPessoa {
  servidorId?: string;
  nome: string;
  email: string;
  siape: string;
  setorId: string;
  cargo: string;
  campus: string;
  cpfMascarado?: string | null;
  ativo: boolean;
  papeis: string[];
}

function SenhaGerada({ senha }: { senha: string }) {
  return (
    <Aviso tipo="sucesso" titulo="Senha provisória criada">
      <p>
        Entregue esta senha à pessoa. Ela vai aparecer só agora e precisará ser trocada no primeiro acesso:
      </p>
      <p className="mt-2 font-mono text-xl font-semibold tracking-wider select-all">{senha}</p>
    </Aviso>
  );
}

export function FormularioPessoa({
  inicial,
  setores,
  grupos,
}: {
  inicial: DadosPessoa;
  setores: { id: string; rotulo: string }[];
  grupos: GrupoPapeis[];
}) {
  const [estado, acao, pendente] = useAcao<EstadoPessoa>(salvarPessoaAcao, {});
  const e = estado.erros ?? {};
  const servidorId = inicial.servidorId ?? estado.servidorId;
  return (
    <form onSubmit={acao} className="flex max-w-2xl flex-col gap-5">
      {estado.senhaProvisoria && <SenhaGerada senha={estado.senhaProvisoria} />}
      {estado.ok && !estado.senhaProvisoria && <Aviso tipo="sucesso">{estado.mensagem}</Aviso>}
      {Object.keys(e).length > 0 && <Aviso tipo="erro">Corrija os campos marcados abaixo.</Aviso>}
      {servidorId && <input type="hidden" name="servidorId" value={servidorId} />}
      <Campo rotulo="Nome completo" name="nome" defaultValue={inicial.nome} erro={e.nome} autoComplete="off" />
      <Campo rotulo="E-mail institucional" name="email" type="email" defaultValue={inicial.email} erro={e.email} ajuda="É o login da pessoa no sistema." />
      <div className="grid gap-5 sm:grid-cols-2">
        <Campo rotulo="SIAPE" name="siape" inputMode="numeric" defaultValue={inicial.siape} erro={e.siape} opcional />
        <Campo
          rotulo="CPF"
          name="cpf"
          inputMode="numeric"
          erro={e.cpf}
          opcional
          ajuda={inicial.cpfMascarado ? `Atual: ${inicial.cpfMascarado}. Preencha só para trocar.` : "Só será usado para o login gov.br no futuro."}
        />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Selecao rotulo="Setor" name="setorId" defaultValue={inicial.setorId} opcional>
          <option value="">Sem setor</option>
          {setores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.rotulo}
            </option>
          ))}
        </Selecao>
        <Campo rotulo="Cargo" name="cargo" defaultValue={inicial.cargo} opcional />
      </div>
      <Campo rotulo="Câmpus ou Reitoria" name="campus" defaultValue={inicial.campus} opcional />

      <fieldset className="flex flex-col gap-4 rounded-lg border border-borda p-4">
        <legend className="px-1 font-semibold">Papéis</legend>
        <p className="text-sm text-texto-suave">
          Todo servidor cadastrado já pode acompanhar os próprios avisos, solicitar materiais e ver a agenda. Marque só o que for além disso.
        </p>
        {e.papeis && <p className="text-sm font-semibold text-perigo">{e.papeis}</p>}
        {grupos.map((g) => (
          <div key={g.modulo}>
            <p className="mb-1 font-semibold">{g.nome}</p>
            <ul className="flex flex-col gap-1">
              {g.papeis.map((p) => (
                <li key={p.codigo}>
                  <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1">
                    <input type="checkbox" name="papeis" value={p.codigo} defaultChecked={inicial.papeis.includes(p.codigo)} className="mt-1 size-5 accent-[var(--primaria)]" />
                    <span>
                      <span className="font-semibold">{p.nome}</span>
                      <span className="block text-sm text-texto-suave">{p.descricao}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </fieldset>

      <Selecao rotulo="Situação" name="ativo" defaultValue={inicial.ativo ? "sim" : "nao"}>
        <option value="sim">Ativo (pode entrar no sistema)</option>
        <option value="nao">Desativado</option>
      </Selecao>
      <div className="flex gap-3">
        <Botao type="submit" disabled={pendente}>
          {pendente ? "Salvando…" : servidorId ? "Salvar alterações" : "Cadastrar pessoa"}
        </Botao>
        <BotaoLink href="/painel/admin/pessoas" variante="fantasma">
          Voltar
        </BotaoLink>
      </div>
    </form>
  );
}

export function RedefinirSenha({ contaId }: { contaId: string }) {
  const [estado, acao, pendente] = useAcao<EstadoPessoa>(redefinirSenhaAcao, {});
  return (
    <form onSubmit={acao} className="flex max-w-2xl flex-col gap-3">
      <input type="hidden" name="contaId" value={contaId} />
      {estado.senhaProvisoria && <SenhaGerada senha={estado.senhaProvisoria} />}
      <p className="text-texto-suave">Gera uma nova senha provisória e desbloqueia a conta. A senha antiga deixa de funcionar.</p>
      <Botao type="submit" variante="secundario" disabled={pendente} className="self-start">
        Gerar nova senha
      </Botao>
    </form>
  );
}
