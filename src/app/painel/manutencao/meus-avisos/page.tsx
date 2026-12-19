import Link from "next/link";
import { Inbox } from "lucide-react";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { BotaoLink } from "@/ui/components/botao";
import { TituloPagina } from "@/ui/components/titulo";
import { EstadoVazio } from "@/ui/components/vazio";
import { formatarData } from "@/core/util";
import { P } from "@/modules/manutencao/permissoes";
import { SeloStatus } from "@/modules/manutencao/ui/status";

export const metadata = { title: "Meus avisos" };

export default async function MeusAvisos() {
  const u = await exigirPermissao(P.meusAvisos);
  const lista = await db.chamado.findMany({
    where: { solicitanteId: u.id },
    include: { local: { select: { nome: true } }, categoria: { select: { nome: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return (
    <>
      <TituloPagina titulo="Meus avisos" descricao="Avisos que você enviou com login." acoes={<BotaoLink href="/avisar">Avisar um problema</BotaoLink>} />
      {lista.length === 0 ? (
        <EstadoVazio icone={Inbox} titulo="Você ainda não enviou avisos com login" acao={<BotaoLink href="/avisar">Avisar um problema</BotaoLink>}>
          Os avisos que você enviar enquanto estiver logado aparecem aqui.
        </EstadoVazio>
      ) : (
        <ul className="divide-y divide-borda rounded-lg border border-borda bg-superficie">
          {lista.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <Link href={`/acompanhar/${c.protocolo}?chave=${c.chaveAcompanhamento}`} className="font-semibold tabular-nums">{c.protocolo}</Link>
                <p className="text-sm text-texto-suave">
                  {c.categoria.nome} · {c.local?.nome ?? c.localTexto} · {formatarData(c.createdAt)}
                </p>
              </div>
              <SeloStatus status={c.status} publico />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
