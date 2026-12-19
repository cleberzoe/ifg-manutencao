import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/core/db";
import { usuarioAtual } from "@/core/auth/sessao";

const schema = z.object({ endpoint: z.string().url(), keys: z.object({ p256dh: z.string(), auth: z.string() }) });

export async function POST(req: Request) {
  const u = await usuarioAtual();
  if (!u) return new Response(null, { status: 401 });
  const d = schema.safeParse(await req.json().catch(() => null));
  if (!d.success) return NextResponse.json({ erro: "Inscrição inválida" }, { status: 400 });
  await db.pushInscricao.upsert({
    where: { endpoint: d.data.endpoint },
    create: { usuarioId: u.id, endpoint: d.data.endpoint, p256dh: d.data.keys.p256dh, auth: d.data.keys.auth },
    update: { usuarioId: u.id, p256dh: d.data.keys.p256dh, auth: d.data.keys.auth },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const u = await usuarioAtual();
  if (!u) return new Response(null, { status: 401 });
  const { endpoint } = (await req.json().catch(() => ({}))) as { endpoint?: string };
  if (endpoint) await db.pushInscricao.deleteMany({ where: { endpoint, usuarioId: u.id } });
  return NextResponse.json({ ok: true });
}
