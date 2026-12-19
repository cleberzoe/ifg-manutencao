"use client";

import { useActionState, useEffect, useState, type ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import type { Prioridade, StatusChamado } from "@/generated/prisma/enums";
import { Aviso } from "@/ui/components/aviso";
import { Botao } from "@/ui/components/botao";
import { useTempoReal } from "@/ui/tempo-real";
import { atribuirAcao, mudarPrioridadeAcao, mudarStatusAcao, registrarAcao, type EstadoChamado } from "../acoes";
import { EXIGE_JUSTIFICATIVA, PRIORIDADES, ROTULO_PRIORIDADE, ROTULO_STATUS } from "../regras";

const campo = "min-h-11 w-full rounded-md border-2 border-borda bg-superficie px-3";

function Retorno({ estado }: { estado: EstadoChamado }) {
  if (estado.erro) return <Aviso tipo={estado.conflito ? "alerta" : "erro"}>{estado.erro}</Aviso>;
  if (estado.ok && estado.mensagem) return <Aviso tipo="sucesso">{estado.mensagem}</Aviso>;
  return null;
}

function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-borda bg-superficie p-4">
      <h2 className="mb-3 font-bold">{titulo}</h2>
      {children}
    </section>
  );
}

export interface PropsPainel {
  id: string;
  version: number;
  status: StatusChamado;
  prioridade: Prioridade;
  destinos: StatusChamado[];
  podeTriar: boolean;
  podeAtualizar: boolean;
  usuarioId: string;
  tecnicos: { id: string; nome: string }[];
  fornecedores: { id: string; nome: string }[];
  atribuicaoAtual: { tipo: string; usuarioId: string | null; equipe: string | null; fornecedorId: string | null; contratoRef: string | null } | null;
}

/**
 * Ações sobre o chamado. Guarda a versão que a pessoa começou a editar: se
 * outra pessoa salvar antes, o aviso de conflito aparece em vez de sobrescrever.
 */
export function PainelAcoes(p: PropsPainel) {
  const [versaoBase, setVersaoBase] = useState(p.version);
  const [alteradoPorOutro, setAlteradoPorOutro] = useState(false);

  useTempoReal((e) => {
    if (e.id === p.id && e.por !== p.usuarioId && (e.version ?? 0) > versaoBase) setAlteradoPorOutro(true);
  });

  const [estStatus, acaoStatus, pendStatus] = useActionState<EstadoChamado, FormData>(mudarStatusAcao, {});
  const [estPrio, acaoPrio] = useActionState<EstadoChamado, FormData>(mudarPrioridadeAcao, {});
  const [estAtr, acaoAtr, pendAtr] = useActionState<EstadoChamado, FormData>(atribuirAcao, {});
  const [estReg, acaoReg, pendReg] = useActionState<EstadoChamado, FormData>(registrarAcao, {});

  // Depois de salvar com sucesso, passa a editar a versão nova
  useEffect(() => {
    if (estStatus.ok || estPrio.ok || estAtr.ok || estReg.ok) {
      setVersaoBase(p.version);
      setAlteradoPorOutro(false);
    }
  }, [estStatus, estPrio, estAtr, estReg, p.version]);
  useEffect(() => {
    if ([estStatus, estPrio, estAtr, estReg].some((e) => e.conflito)) setAlteradoPorOutro(true);
  }, [estStatus, estPrio, estAtr, estReg]);

  const [para, setPara] = useState<StatusChamado | "">("");
  const [tipoResp, setTipoResp] = useState(p.atribuicaoAtual?.tipo ?? "TECNICO");
  const ocultos = (
    <>
      <input type="hidden" name="id" value={p.id} />
      <input type="hidden" name="version" value={versaoBase} />
    </>
  );

  return (
    <div className="flex flex-col gap-4">
      {alteradoPorOutro && (
        <div role="alert" className="flex flex-col gap-2 rounded-lg border-2 border-alerta-600 bg-alerta-50 p-4 text-alerta-600">
          <p className="font-bold">Outra pessoa alterou este chamado agora.</p>
          <p className="text-sm">Os dados da página já foram atualizados. Confira antes de salvar a sua mudança.</p>
          <Botao
            variante="secundario"
            className="self-start"
            onClick={() => {
              setVersaoBase(p.version);
              setAlteradoPorOutro(false);
            }}
          >
            <RefreshCw aria-hidden className="size-4" /> Já conferi, continuar editando
          </Botao>
        </div>
      )}

      {p.destinos.length > 0 && (
        <Bloco titulo="Mudar status">
          <form action={acaoStatus} className="flex flex-col gap-3">
            {ocultos}
            <Retorno estado={estStatus} />
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Novo status
              <select name="para" required value={para} onChange={(e) => setPara(e.target.value as StatusChamado)} className={campo}>
                <option value="" disabled>
                  Escolha…
                </option>
                {p.destinos.map((s) => (
                  <option key={s} value={s}>
                    {ROTULO_STATUS[s]}
                  </option>
                ))}
              </select>
            </label>
            {para === "AGENDADO" && (
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Data e hora
                <input type="datetime-local" name="agendadoPara" required className={campo} />
              </label>
            )}
            {para === "DUPLICADO" && (
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Protocolo do chamado original
                <input name="duplicadoDe" required placeholder="MAN-2027-000123" className={`${campo} uppercase`} />
              </label>
            )}
            {para && (
              <label className="flex flex-col gap-1 text-sm font-semibold">
                {EXIGE_JUSTIFICATIVA.includes(para) ? "Justificativa (obrigatória, aparece para quem avisou)" : "Mensagem para quem avisou (opcional)"}
                <textarea name="justificativa" rows={2} required={EXIGE_JUSTIFICATIVA.includes(para)} className={`${campo} py-2`} />
              </label>
            )}
            <Botao type="submit" disabled={pendStatus || !para} className="self-start">
              Salvar status
            </Botao>
          </form>
        </Bloco>
      )}

      {p.podeTriar && (
        <Bloco titulo="Prioridade e responsável">
          <form action={acaoPrio} className="mb-4 flex flex-wrap items-end gap-2">
            {ocultos}
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Prioridade
              <select name="prioridade" defaultValue={p.prioridade} key={p.prioridade} className={campo}>
                {PRIORIDADES.map((x) => (
                  <option key={x} value={x}>
                    {ROTULO_PRIORIDADE[x]}
                  </option>
                ))}
              </select>
            </label>
            <Botao type="submit" variante="secundario">
              Salvar
            </Botao>
            <div className="w-full">
              <Retorno estado={estPrio} />
            </div>
          </form>
          <form action={acaoAtr} className="flex flex-col gap-3">
            {ocultos}
            <Retorno estado={estAtr} />
            <fieldset className="flex flex-wrap gap-2">
              <legend className="mb-1 text-sm font-semibold">Quem vai resolver</legend>
              {[
                ["TECNICO", "Técnico"],
                ["EQUIPE", "Equipe interna"],
                ["TERCEIRIZADA", "Empresa terceirizada"],
              ].map(([v, r]) => (
                <label key={v} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border-2 border-borda px-3 text-sm has-checked:border-primaria has-checked:bg-primaria-sutil">
                  <input type="radio" name="tipo" value={v} checked={tipoResp === v} onChange={() => setTipoResp(v!)} className="accent-[var(--primaria)]" />
                  {r}
                </label>
              ))}
            </fieldset>
            {tipoResp === "TECNICO" && (
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Técnico
                <select name="usuarioId" defaultValue={p.atribuicaoAtual?.usuarioId ?? ""} className={campo}>
                  {p.tecnicos.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nome}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {tipoResp === "EQUIPE" && (
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Equipe
                <input name="equipe" defaultValue={p.atribuicaoAtual?.equipe ?? ""} placeholder="Ex.: Equipe de limpeza" className={campo} />
              </label>
            )}
            {tipoResp === "TERCEIRIZADA" && (
              <>
                <label className="flex flex-col gap-1 text-sm font-semibold">
                  Empresa
                  <select name="fornecedorId" defaultValue={p.atribuicaoAtual?.fornecedorId ?? ""} className={campo}>
                    <option value="">Escolha…</option>
                    {p.fornecedores.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.nome}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-sm font-semibold">
                  Nº do contrato <span className="font-normal text-texto-suave">(opcional)</span>
                  <input name="contratoRef" defaultValue={p.atribuicaoAtual?.contratoRef ?? ""} placeholder="Ex.: 12/2026" className={campo} />
                </label>
                {p.fornecedores.length === 0 && <p className="text-sm text-texto-suave">Nenhuma empresa cadastrada. Cadastre em Administração › Fornecedores.</p>}
              </>
            )}
            <Botao type="submit" variante="secundario" disabled={pendAtr} className="self-start">
              Definir responsável
            </Botao>
          </form>
        </Bloco>
      )}

      {p.podeAtualizar && (
        <Bloco titulo="Registrar">
          <form action={acaoReg} className="flex flex-col gap-3" key={estReg.ok ? p.version : "form"}>
            {ocultos}
            <Retorno estado={estReg} />
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Comentário
              <textarea name="texto" rows={3} className={`${campo} py-2`} />
            </label>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" name="publico" className="size-5 accent-[var(--primaria)]" />
              Mostrar este comentário para quem avisou
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Horas trabalhadas
                <input name="horas" inputMode="decimal" placeholder="Ex.: 1,5" className={campo} />
              </label>
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Materiais usados
                <input name="materiais" placeholder="Ex.: 2 lâmpadas LED 18 W" className={campo} />
              </label>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Fotos
                <input type="file" name="fotos" accept="image/*" multiple className="min-h-11 text-sm" />
              </label>
              <label className="flex flex-col gap-1 text-sm font-semibold">
                As fotos são de
                <select name="rotuloFotos" className={campo}>
                  <option value="antes">Antes do serviço</option>
                  <option value="depois">Depois do serviço</option>
                </select>
              </label>
            </div>
            <Botao type="submit" disabled={pendReg} className="self-start">
              {pendReg ? "Salvando…" : "Salvar registro"}
            </Botao>
          </form>
        </Bloco>
      )}
    </div>
  );
}
