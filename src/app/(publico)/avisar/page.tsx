import type { Metadata } from "next";
import { FormularioAviso } from "@/modules/manutencao/ui/formulario-aviso";
import { opcoesDeCategoria, opcoesDeLocal } from "@/modules/manutencao/servicos/opcoes-publicas";

export const metadata: Metadata = { title: "Avisar um problema" };

export default async function Avisar({ searchParams }: PageProps<"/avisar">) {
  const sp = await searchParams;
  const codigo = typeof sp.l === "string" ? sp.l.toUpperCase() : null;
  const [locais, categorias] = await Promise.all([opcoesDeLocal(), opcoesDeCategoria()]);
  const localInicial = codigo ? (locais.find((l) => l.codigo === codigo) ?? null) : null;
  return (
    <>
      <h1 className="mb-6 text-[1.75rem] leading-tight font-semibold tracking-tight">Avisar um problema</h1>
      <FormularioAviso locais={locais} categorias={categorias} localInicial={localInicial} origem={sp.qr === "1" ? "QRCODE" : "LINK"} />
    </>
  );
}
