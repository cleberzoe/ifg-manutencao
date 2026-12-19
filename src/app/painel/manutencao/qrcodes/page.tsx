import QRCode from "qrcode";
import { Printer, QrCode as IconeQr } from "lucide-react";
import { db } from "@/core/db";
import { env } from "@/core/env";
import { exigirPermissao } from "@/core/auth/sessao";
import { achatarArvore, arvoreDeLocais } from "@/core/locais/servico";
import { TituloPagina } from "@/ui/components/titulo";
import { formatarData } from "@/core/util";
import { P } from "@/modules/manutencao/permissoes";
import { cn } from "@/core/util";

export const metadata = { title: "QR codes e placas" };

export default async function QrCodes() {
  await exigirPermissao(P.configurar);
  const base = env().APP_URL.replace(/\/$/, "");
  const plano = achatarArvore(await arvoreDeLocais(true));
  const qrs = new Map((await db.qrCode.findMany()).map((q) => [q.localId, q]));
  const svgGenerico = await QRCode.toString(`${base}/avisar`, { type: "svg", margin: 1, errorCorrectionLevel: "M" });

  return (
    <>
      <TituloPagina
        titulo="QR codes e placas"
        descricao="Marque os locais e gere o PDF das placas para imprimir. Cada placa leva ao formulário com o local já preenchido."
      />
      <section className="mb-8 flex flex-wrap items-center gap-6 rounded-lg border border-borda bg-superficie p-4">
        <div className="size-28 shrink-0 bg-white p-1" dangerouslySetInnerHTML={{ __html: svgGenerico }} aria-hidden />
        <div className="min-w-60 flex-1">
          <h2 className="font-bold">QR code geral (sem local)</h2>
          <p className="text-sm text-texto-suave">Para murais, site e redes sociais. A pessoa escolhe o local no formulário.</p>
          <p className="mt-1 text-sm font-semibold">{base}/avisar</p>
        </div>
        <div className="flex gap-2">
          <a href="/api/manutencao/placas?generico=1&tamanho=A5" target="_blank" className="inline-flex min-h-11 items-center gap-2 rounded-md border-2 border-primaria px-4 font-semibold text-primaria no-underline">
            <Printer aria-hidden className="size-5" /> Placa A5
          </a>
          <a href="/api/manutencao/placas?generico=1&tamanho=A6" target="_blank" className="inline-flex min-h-11 items-center gap-2 rounded-md border-2 border-primaria px-4 font-semibold text-primaria no-underline">
            <Printer aria-hidden className="size-5" /> Placa A6
          </a>
        </div>
      </section>

      <form action="/api/manutencao/placas" method="get" target="_blank" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <fieldset className="flex gap-2">
            <legend className="mb-1 font-semibold">Tamanho da placa</legend>
            {(["A6", "A5"] as const).map((t) => (
              <label key={t} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border-2 border-borda px-3 has-checked:border-primaria has-checked:bg-primaria-sutil">
                <input type="radio" name="tamanho" value={t} defaultChecked={t === "A6"} className="size-4 accent-[var(--primaria)]" />
                {t} {t === "A6" ? "(10,5 × 14,8 cm)" : "(14,8 × 21 cm)"}
              </label>
            ))}
          </fieldset>
          <button type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primaria px-4 font-semibold text-primaria-texto">
            <Printer aria-hidden className="size-5" /> Gerar PDF dos marcados
          </button>
        </div>
        <SelecaoLocais
          itens={plano.map((l) => ({
            id: l.id,
            nome: l.nome,
            codigo: l.codigo,
            nivel: l.nivel,
            selecionavel: l.tipo === "AMBIENTE" || l.tipo === "AREA_EXTERNA",
            leituras: qrs.get(l.id)?.leituras ?? 0,
            impresso: qrs.get(l.id)?.ultimaImpressaoEm ?? null,
          }))}
        />
      </form>
    </>
  );
}

function SelecaoLocais({
  itens,
}: {
  itens: { id: string; nome: string; codigo: string; nivel: number; selecionavel: boolean; leituras: number; impresso: Date | null }[];
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-borda bg-superficie">
      <table className="w-full text-left">
        <caption className="sr-only">Locais para gerar placas</caption>
        <thead className="border-b border-borda bg-bg-sutil text-sm">
          <tr>
            <th scope="col" className="px-4 py-3">Local</th>
            <th scope="col" className="px-4 py-3">Endereço curto</th>
            <th scope="col" className="px-4 py-3">Leituras</th>
            <th scope="col" className="px-4 py-3">Última impressão</th>
          </tr>
        </thead>
        <tbody>
          {itens.map((l) => (
            <tr key={l.id} className="border-b border-borda last:border-0">
              <td className="px-4 py-1">
                {l.selecionavel ? (
                  <label className="flex min-h-11 cursor-pointer items-center gap-3" style={{ paddingLeft: `${l.nivel * 1.25}rem` }}>
                    <input type="checkbox" name="ids" value={l.id} className="size-5 accent-[var(--primaria)]" />
                    {l.nome}
                  </label>
                ) : (
                  <span className={cn("flex min-h-11 items-center font-bold")} style={{ paddingLeft: `${l.nivel * 1.25}rem` }}>
                    <IconeQr aria-hidden className="mr-2 size-4 text-texto-suave" />
                    {l.nome}
                  </span>
                )}
              </td>
              <td className="px-4 py-1 text-sm tabular-nums">{l.selecionavel ? `/r/${l.codigo}` : ""}</td>
              <td className="px-4 py-1 text-sm tabular-nums">{l.selecionavel ? l.leituras : ""}</td>
              <td className="px-4 py-1 text-sm">{l.impresso ? formatarData(l.impresso) : l.selecionavel ? "Nunca" : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
