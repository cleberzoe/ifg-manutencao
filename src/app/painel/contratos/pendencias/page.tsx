import Link from "next/link";
import { exigirPermissao } from "@/core/auth/sessao";
import { TituloPagina } from "@/ui/components/titulo";
import { P } from "@/modules/contratos/permissoes";
import { ROTULO_GRUPO, pendenciasDoServidor, type Pendencia } from "@/modules/contratos/fiscalizacao/pendencias";

export const metadata = { title: "Minhas pendências de fiscalização" };

const ORDEM: Pendencia["grupo"][] = ["notas", "lista", "provisorio", "definitivo", "lancamento"];

export default async function Pendencias() {
  const u = await exigirPermissao(P.fiscalizacaoVer);
  const p = await pendenciasDoServidor(u.servidorId);
  return (
    <>
      <TituloPagina titulo="Minhas pendências de fiscalização" descricao="O que está esperando por você nos contratos em que você é gestor ou fiscal." />
      {p.length === 0 ? (
        <p className="rounded-xl border border-borda bg-superficie p-5">Nada pendente com você agora.</p>
      ) : (
        <div className="flex flex-col gap-6">
          {ORDEM.filter((g) => p.some((x) => x.grupo === g)).map((g) => (
            <section key={g} aria-labelledby={`g-${g}`} className="rounded-xl border border-borda bg-superficie p-5 sm:p-6">
              <h2 id={`g-${g}`} className="text-lg font-semibold tracking-tight">
                {ROTULO_GRUPO[g]}
              </h2>
              <ul className="mt-3 divide-y divide-borda">
                {p
                  .filter((x) => x.grupo === g)
                  .map((x, i) => (
                    <li key={i} className="flex flex-wrap justify-between gap-2 py-2">
                      <Link href={x.href} className="font-medium">
                        {x.titulo}
                      </Link>
                      <span className="text-sm text-texto-suave">{x.contrato}</span>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
