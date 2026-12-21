import { MapPin, Plus } from "lucide-react";
import { exigirPermissao } from "@/core/auth/sessao";
import { achatarArvore, arvoreDeLocais, ROTULO_TIPO } from "@/core/locais/servico";
import { BotaoLink } from "@/ui/components/botao";
import { TituloPagina } from "@/ui/components/titulo";
import { EstadoVazio } from "@/ui/components/vazio";
import { Aviso } from "@/ui/components/aviso";
import { TabelaLocais, type LinhaLocal } from "./tabela";

export const metadata = { title: "Locais" };

export default async function Locais({ searchParams }: PageProps<"/painel/admin/locais">) {
  await exigirPermissao("core.local.gerenciar");
  const sp = await searchParams;
  const lista = achatarArvore(await arvoreDeLocais());
  const linhas: LinhaLocal[] = lista.map((l) => ({
    id: l.id,
    paiId: l.paiId,
    nome: l.nome,
    codigo: l.codigo,
    tipo: l.tipo,
    rotuloTipo: ROTULO_TIPO[l.tipo],
    nivel: l.nivel,
    ativo: l.ativo,
    dentro: achatarArvore(l.filhos).length,
  }));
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
        <TabelaLocais linhas={linhas} destaque={typeof sp.local === "string" ? sp.local : undefined} />
      )}
    </>
  );
}
