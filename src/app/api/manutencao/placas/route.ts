import { db } from "@/core/db";
import { env } from "@/core/env";
import { usuarioAtual } from "@/core/auth/sessao";
import { gerarPlacasPdf, TAMANHOS_PLACA, type Placa, type TamanhoPlaca } from "@/core/pdf/placas";
import { achatarArvore, arvoreDeLocais } from "@/core/locais/servico";
import { P } from "@/modules/manutencao/permissoes";

/** PDF de placas: ?ids=a,b,c&tamanho=A6|A5|A4  ou  ?generico=1 */
export async function GET(req: Request) {
  const u = await usuarioAtual();
  if (!u?.pode(P.configurar)) return new Response("Sem acesso", { status: 403 });
  const sp = new URL(req.url).searchParams;
  const pedido = sp.get("tamanho") as TamanhoPlaca;
  const tamanho: TamanhoPlaca = TAMANHOS_PLACA.includes(pedido) ? pedido : "A6";
  const base = env().APP_URL.replace(/\/$/, "");
  const semProtocolo = base.replace(/^https?:\/\//, "");
  let placas: Placa[];
  if (sp.get("generico") === "1") {
    placas = [{ titulo: "Câmpus Senador Canedo", subtitulo: "Escolha o local no formulário", url: `${base}/avisar`, urlEscrita: `${semProtocolo}/avisar` }];
  } else {
    const ids = sp.getAll("ids").flatMap((v) => v.split(",")).filter(Boolean);
    const plano = achatarArvore(await arvoreDeLocais()).filter((l) => ids.includes(l.id));
    placas = plano.map((l) => ({
      titulo: l.nome,
      subtitulo: l.caminho.split(" › ").slice(0, -1).join(" › "),
      codigo: l.codigo,
      url: `${base}/r/${l.codigo}`,
      urlEscrita: `${semProtocolo}/r/${l.codigo}`,
    }));
    await db.qrCode.createMany({ data: plano.map((l) => ({ localId: l.id })), skipDuplicates: true });
    await db.qrCode.updateMany({ where: { localId: { in: plano.map((l) => l.id) } }, data: { ultimaImpressaoEm: new Date() } });
  }
  if (!placas.length) return new Response("Escolha pelo menos um local.", { status: 400 });
  const pdf = await gerarPlacasPdf(placas, tamanho);
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="placas-${tamanho}.pdf"` },
  });
}
