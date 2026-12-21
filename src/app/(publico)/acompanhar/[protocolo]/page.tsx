import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { acompanhamentoPublico } from "@/modules/manutencao/servicos/avisos";
import { IconeStatus, SeloStatus } from "@/modules/manutencao/ui/status";
import { ROTULO_STATUS_PUBLICO } from "@/modules/manutencao/regras";
import { formatarData, formatarDataHora } from "@/core/util";
import { IconeNome } from "@/ui/icones";
import { FormularioAvaliacao, FormularioReabrir } from "./formularios";
import { AtualizarSozinho } from "@/modules/manutencao/ui/atualizar-sozinho";

export const metadata: Metadata = { title: "Andamento do aviso", robots: { index: false } };

const TEXTO_EVENTO: Record<string, string> = {
  REFORCO: "Mais uma pessoa confirmou o problema.",
  REABERTO: "Aviso reaberto.",
};

export default async function Andamento({ params, searchParams }: PageProps<"/acompanhar/[protocolo]">) {
  const { protocolo } = await params;
  const sp = await searchParams;
  const chave = typeof sp.chave === "string" ? sp.chave : null;
  const a = await acompanhamentoPublico(decodeURIComponent(protocolo), chave);
  if (!a) notFound();

  return (
    <div className="flex flex-col gap-8">
      <AtualizarSozinho segundos={60} />
      <header className="flex flex-col gap-3">
        <p className="text-sm text-texto-suave">Aviso {a.protocolo}</p>
        <h1 className="flex items-center gap-3 text-[1.75rem] leading-tight font-semibold tracking-tight">
          <IconeStatus status={a.status} className="size-8 shrink-0 text-primaria" />
          {ROTULO_STATUS_PUBLICO[a.status]}
        </h1>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-base">
          <dt className="text-texto-suave">Problema</dt>
          <dd className="flex items-center gap-2 font-semibold">
            <IconeNome nome={a.categoria.icone} aria-hidden className="size-5" />
            {a.categoria.nome}
          </dd>
          <dt className="text-texto-suave">Local</dt>
          <dd className="font-semibold">{a.local}</dd>
          <dt className="text-texto-suave">Avisado em</dt>
          <dd>{formatarData(a.criadoEm)}</dd>
          {a.agendadoPara && a.status === "AGENDADO" && (
            <>
              <dt className="text-texto-suave">Agendado para</dt>
              <dd className="font-semibold">{formatarDataHora(a.agendadoPara)}</dd>
            </>
          )}
          {a.reforcos > 0 && (
            <>
              <dt className="text-texto-suave">Confirmações</dt>
              <dd>Mais {a.reforcos} pessoa(s) avisaram o mesmo problema</dd>
            </>
          )}
        </dl>
        {a.duplicadoDe && (
          <p>
            Este aviso foi juntado ao <Link href={`/acompanhar/${a.duplicadoDe}`}>{a.duplicadoDe}</Link>, que trata do mesmo problema.
          </p>
        )}
      </header>

      <section aria-labelledby="historico">
        <h2 id="historico" className="mb-4 text-lg font-semibold">
          Histórico
        </h2>
        <ol className="relative flex flex-col gap-5 border-l-2 border-borda pl-6">
          {a.eventos.map((e) => (
            <li key={e.id} className="relative">
              <span aria-hidden className="absolute top-1.5 -left-[31px] size-3 rounded-full border-2 border-superficie bg-primaria" />
              <p className="text-sm text-texto-suave">{formatarDataHora(e.createdAt)}</p>
              {e.statusPara && e.tipo !== "CRIADO" && <SeloStatus status={e.statusPara} publico className="mt-1" />}
              {(e.texto ?? TEXTO_EVENTO[e.tipo]) && <p className="mt-1">{e.texto ?? TEXTO_EVENTO[e.tipo]}</p>}
            </li>
          ))}
        </ol>
      </section>

      {a.podeAvaliar && chave && (
        <section className="rounded-lg border border-primaria p-4">
          <FormularioAvaliacao protocolo={a.protocolo} chave={chave} />
        </section>
      )}
      {a.avaliacao && <p className="text-texto-suave">Você avaliou este atendimento com {a.avaliacao} de 5 estrelas. Obrigado!</p>}
      {a.podeReabrir && chave && <FormularioReabrir protocolo={a.protocolo} chave={chave} />}
      {!a.dono && a.status === "CONCLUIDO" && (
        <p className="text-sm text-texto-suave">Para avaliar ou reabrir, use o link recebido ao enviar o aviso.</p>
      )}
      <p className="text-sm text-texto-suave">Esta página se atualiza sozinha a cada minuto.</p>
    </div>
  );
}
