import { notFound } from "next/navigation";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { TituloPagina } from "@/ui/components/titulo";
import { FormularioPessoa, RedefinirSenha } from "../formulario";
import { opcoesPessoa } from "../dados";

export default async function EditarPessoa({ params }: PageProps<"/painel/admin/pessoas/[id]">) {
  await exigirPermissao("core.usuario.gerenciar");
  const { id } = await params;
  const s = await db.servidor.findUnique({ where: { id }, include: { usuario: { include: { papeis: { include: { papel: true } } } } } });
  if (!s) notFound();
  const { setores, grupos } = await opcoesPessoa();
  return (
    <>
      <TituloPagina titulo={s.nome} />
      <FormularioPessoa
        inicial={{
          servidorId: s.id,
          nome: s.nome,
          email: s.usuario?.email ?? s.email ?? "",
          siape: s.siape ?? "",
          setorId: s.setorId ?? "",
          cargo: s.cargo ?? "",
          campus: s.campus ?? "",
          cpfMascarado: s.cpfMascarado,
          ativo: s.ativo,
          papeis: s.usuario?.papeis.map((p) => p.papel.codigo) ?? [],
        }}
        setores={setores}
        grupos={grupos}
      />
      {s.usuario && (
        <section className="mt-10 border-t-2 border-borda pt-6">
          <h2 className="mb-2 text-lg font-semibold">Senha de acesso</h2>
          <RedefinirSenha contaId={s.usuario.id} />
        </section>
      )}
    </>
  );
}
