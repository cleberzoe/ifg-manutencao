import Link from "next/link";
import { MapPin, Plus } from "lucide-react";
import { exigirPermissao } from "@/core/auth/sessao";
import { achatarArvore, arvoreDeLocais, ROTULO_TIPO } from "@/core/locais/servico";
import { BotaoLink } from "@/ui/components/botao";
import { TituloPagina } from "@/ui/components/titulo";
import { EstadoVazio } from "@/ui/components/vazio";
import { Aviso } from "@/ui/components/aviso";
import { cn } from "@/core/util";

export const metadata = { title: "Locais" };

export default async function Locais({ searchParams }: PageProps<"/painel/admin/locais">) {
  await exigirPermissao("core.local.gerenciar");
  const sp = await searchParams;
  const lista = achatarArvore(await arvoreDeLocais());
  return (
    <>
      <TituloPagina
        titulo="Locais"
        descricao="Blocos, pavimentos e ambientes do câmpus. Cada local tem um código curto usado no QR code da placa."
        acoes={
          <BotaoLink href="/painel/admin/locais/novo">
            <Plus aria-hidden className="size-5" /> Novo bloco ou área
          </BotaoLink>
        }
      />
      {sp.salvo && <Aviso tipo="sucesso" className="mb-4">Local salvo.</Aviso>}
      {typeof sp.duplicado === "string" && (
        <Aviso tipo="sucesso" className="mb-4">
          {sp.duplicado === "1" ? "Local duplicado." : `Local duplicado com tudo que fica dentro (${sp.duplicado} locais criados).`} Gere as placas novas em QR codes e placas.
        </Aviso>
      )}
      {lista.length === 0 ? (
        <EstadoVazio icone={MapPin} titulo="Nenhum local cadastrado" acao={<BotaoLink href="/painel/admin/locais/novo">Cadastrar o primeiro bloco</BotaoLink>}>
          Comece pelos blocos. Depois cadastre os pavimentos e, dentro deles, os ambientes.
        </EstadoVazio>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-borda bg-superficie">
          <table className="w-full text-left">
            <caption className="sr-only">Locais em ordem hierárquica</caption>
            <thead className="border-b border-borda bg-bg-sutil text-sm">
              <tr>
                <th scope="col" className="px-4 py-3">Local</th>
                <th scope="col" className="px-4 py-3">Código</th>
                <th scope="col" className="px-4 py-3">Tipo</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">Ações</span></th>
              </tr>
            </thead>
            <tbody>
              {lista.map((l) => (
                <tr key={l.id} className={cn("border-b border-borda last:border-0", !l.ativo && "text-texto-suave")}>
                  <td className="px-4 py-2">
                    <span style={{ paddingLeft: `${l.nivel * 1.5}rem` }} className={cn("block", l.nivel === 0 && "font-bold")}>
                      {l.nome}
                      {!l.ativo && <span className="ml-2 text-sm">(desativado)</span>}
                    </span>
                  </td>
                  <td className="px-4 py-2 font-semibold tabular-nums">{l.codigo}</td>
                  <td className="px-4 py-2 text-sm">{ROTULO_TIPO[l.tipo]}</td>
                  <td className="px-4 py-2">
                    <div className="flex justify-end gap-1">
                      {l.tipo !== "AMBIENTE" && (
                        <Link href={`/painel/admin/locais/novo?pai=${l.id}`} className="inline-flex min-h-11 items-center px-2 text-sm">
                          Adicionar dentro<span className="sr-only"> de {l.nome}</span>
                        </Link>
                      )}
                      <Link href={`/painel/admin/locais/${l.id}`} className="inline-flex min-h-11 items-center px-2 text-sm">
                        Editar<span className="sr-only"> {l.nome}</span>
                      </Link>
                      <Link href={`/painel/admin/locais/${l.id}/duplicar`} className="inline-flex min-h-11 items-center px-2 text-sm">
                        Duplicar<span className="sr-only"> {l.nome}</span>
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
