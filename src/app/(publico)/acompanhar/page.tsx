import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Botao } from "@/ui/components/botao";
import { MeusAvisosAparelho } from "@/modules/manutencao/ui/meus-avisos-aparelho";

export const metadata: Metadata = { title: "Acompanhar um aviso" };

async function buscar(form: FormData) {
  "use server";
  const p = String(form.get("protocolo") ?? "").trim().toUpperCase().replace(/\s+/g, "");
  if (p) redirect(`/acompanhar/${encodeURIComponent(p)}`);
}

export default function Acompanhar() {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-[1.75rem] font-semibold tracking-tight">Acompanhar um aviso</h1>
        <p className="mt-1 text-texto-suave">Digite o número que você recebeu ao enviar o aviso.</p>
      </div>
      <form action={buscar} className="flex max-w-md flex-col gap-3">
        <label htmlFor="protocolo" className="font-semibold">
          Número do protocolo
        </label>
        <input
          id="protocolo"
          name="protocolo"
          required
          placeholder="MAN-2027-000123"
          autoCapitalize="characters"
          className="min-h-12 rounded-md border border-borda-controle bg-superficie px-3 text-lg tabular-nums uppercase"
        />
        <Botao type="submit" tamanho="lg">
          Ver andamento
        </Botao>
      </form>
      <MeusAvisosAparelho />
    </div>
  );
}
