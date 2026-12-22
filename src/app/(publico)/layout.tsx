import { BarraGov } from "@/ui/layout/barra-gov";
import { CabecalhoPublico, RodapePublico } from "@/ui/layout/cabecalho-publico";
import { VLibras } from "@/ui/layout/vlibras";
import { EnviarPendentes } from "@/modules/manutencao/ui/enviar-pendentes";

export default function LayoutPublico({ children }: { children: React.ReactNode }) {
  return (
    <>
      <BarraGov />
      <CabecalhoPublico />
      <EnviarPendentes />
      <main id="conteudo" className="mx-auto max-w-3xl px-4 py-6">
        {children}
      </main>
      <RodapePublico />
      <VLibras />
    </>
  );
}
