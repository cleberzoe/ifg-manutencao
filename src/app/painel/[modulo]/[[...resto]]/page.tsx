import { notFound } from "next/navigation";
import { Hammer } from "lucide-react";
import { exigirUsuario } from "@/core/auth/sessao";
import { modulo as acharModulo } from "@/core/modules/registro";
import { TituloPagina } from "@/ui/components/titulo";

/** Página dos módulos ainda não implementados (manifesto com emBreve). */
export default async function ModuloEmBreve({ params }: PageProps<"/painel/[modulo]/[[...resto]]">) {
  await exigirUsuario();
  const { modulo: id } = await params;
  const m = acharModulo(id);
  if (!m?.emBreve) notFound();
  return (
    <>
      <TituloPagina titulo={m.nome} descricao={m.descricao} />
      <div className="flex max-w-prose flex-col gap-4">
        <p className="flex items-center gap-2 font-semibold">
          <Hammer aria-hidden className="size-5" /> Este módulo ainda está em construção.
        </p>
        {m.previsto?.length ? (
          <section aria-labelledby="previsto">
            <h2 id="previsto" className="mb-2 text-lg font-semibold">
              O que está previsto
            </h2>
            <ul className="list-disc pl-6">
              {m.previsto.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </section>
        ) : null}
        <p className="text-texto-suave">
          A estrutura já está pronta: o módulo é a pasta <code>src/modules/{m.id}</code>. Veja no README a seção “Como criar um módulo”.
        </p>
      </div>
    </>
  );
}
