import { NextResponse } from "next/server";
import { db } from "@/core/db";

/** Endereço curto do QR code: /r/{codigo} → formulário com o local preenchido. */
export async function GET(req: Request, ctx: RouteContext<"/r/[codigo]">) {
  const { codigo } = await ctx.params;
  const c = decodeURIComponent(codigo).toUpperCase();
  const local = await db.local.findUnique({ where: { codigo: c }, select: { id: true } });
  if (local) {
    await db.qrCode
      .upsert({
        where: { localId: local.id },
        create: { localId: local.id, leituras: 1, ultimaLeituraEm: new Date() },
        update: { leituras: { increment: 1 }, ultimaLeituraEm: new Date() },
      })
      .catch(() => {});
  }
  const destino = new URL(local ? `/avisar?l=${encodeURIComponent(c)}&qr=1` : "/avisar?qr=1", req.url);
  return NextResponse.redirect(destino, 302);
}
