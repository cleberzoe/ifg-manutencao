import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FormularioInstalacao } from "./formulario";
import { instalacaoAberta } from "./acoes";

export const metadata: Metadata = { title: "Instalar o sistema", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Primeiro acesso: cria a conta de administrador. Some assim que existe qualquer conta. */
export default async function Instalar() {
  if (!(await instalacaoAberta())) notFound();
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <div>
        <h1 className="text-[1.75rem] font-semibold tracking-tight">Instalar o sistema</h1>
        <p className="mt-1 text-texto-suave">Crie a conta do administrador. Depois disso, esta página deixa de existir e as outras pessoas são cadastradas em Administração.</p>
      </div>
      <FormularioInstalacao />
    </div>
  );
}
