import Link from "next/link";
import { revalidatePath } from "next/cache";
import { BellRing } from "lucide-react";
import { db } from "@/core/db";
import { exigirUsuario } from "@/core/auth/sessao";
import { TituloPagina } from "@/ui/components/titulo";
import { EstadoVazio } from "@/ui/components/vazio";
import { AtivarPush } from "@/ui/layout/ativar-push";
import { formatarDataHora, cn } from "@/core/util";

export const metadata = { title: "Notificações" };

async function marcarTodas() {
  "use server";
  const u = await exigirUsuario();
  await db.notificacao.updateMany({ where: { usuarioId: u.id, lidaEm: null }, data: { lidaEm: new Date() } });
  revalidatePath("/painel", "layout");
}

export default async function Notificacoes() {
  const u = await exigirUsuario();
  const lista = await db.notificacao.findMany({ where: { usuarioId: u.id }, orderBy: { createdAt: "desc" }, take: 100 });
  return (
    <>
      <TituloPagina
        titulo="Notificações"
        acoes={
          lista.some((n) => !n.lidaEm) ? (
            <form action={marcarTodas}>
              <button type="submit" className="min-h-11 rounded-md border border-primaria px-4 font-semibold text-primaria">
                Marcar todas como lidas
              </button>
            </form>
          ) : null
        }
      />
      <div className="mb-6">
        <AtivarPush chavePublica={process.env.VAPID_PUBLIC_KEY ?? null} />
      </div>
      {lista.length === 0 ? (
        <EstadoVazio icone={BellRing} titulo="Nenhuma notificação">
          Avisos novos, atribuições e reaberturas aparecem aqui.
        </EstadoVazio>
      ) : (
        <ul className="divide-y divide-borda rounded-lg border border-borda bg-superficie">
          {lista.map((n) => (
            <li key={n.id} className={cn("px-4 py-3", !n.lidaEm && "bg-primaria-sutil")}>
              <p className={cn(!n.lidaEm && "font-semibold")}>
                {n.link ? <Link href={n.link}>{n.titulo}</Link> : n.titulo}
                {!n.lidaEm && <span className="sr-only"> (não lida)</span>}
              </p>
              {n.corpo && <p className="text-sm text-texto-suave">{n.corpo}</p>}
              <p className="text-xs text-texto-suave">{formatarDataHora(n.createdAt)}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
