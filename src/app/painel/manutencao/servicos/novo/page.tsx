import { exigirPermissao } from "@/core/auth/sessao";
import { TituloPagina } from "@/ui/components/titulo";
import { P } from "@/modules/manutencao/permissoes";
import { FormularioServico } from "@/modules/manutencao/ui/formulario-servico";
import { opcoesServico, paraInputLocal } from "@/modules/manutencao/servicos/opcoes-servico";

export default async function NovoServico() {
  await exigirPermissao(P.agendaGerenciar);
  const op = await opcoesServico();
  const amanha = new Date(Date.now() + 86_400_000);
  amanha.setUTCHours(11, 0, 0, 0); // 8h em Brasília
  return (
    <>
      <TituloPagina titulo="Novo serviço preventivo" />
      <FormularioServico
        {...op}
        inicial={{ nome: "", descricao: "", periodicidade: "MENSAL", intervalo: 1, inicio: paraInputLocal(amanha), duracaoMin: 60, usuarioId: "", fornecedorId: "", contratoRef: "", checklist: "", ativo: true, localIds: [] }}
      />
    </>
  );
}
