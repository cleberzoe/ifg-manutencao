import { exigirUsuario } from "@/core/auth/sessao";
import { modulo } from "@/core/modules/registro";
import { TituloPagina } from "@/ui/components/titulo";
import { FormularioSenha } from "./formulario";

export default async function MinhaConta() {
  const u = await exigirUsuario();
  return (
    <>
      <TituloPagina titulo="Minha conta" />
      <section className="mb-8">
        <h2 className="mb-2 text-lg font-semibold">Seus papéis</h2>
        {u.papeis.length === 0 ? (
          <p className="text-texto-suave">Você ainda não tem papéis atribuídos.</p>
        ) : (
          <ul className="list-disc pl-6">
            {u.papeis.map((p) => {
              const m = modulo(p.modulo);
              const def = m?.papeis.find((x) => `${m.id}:${x.codigo}` === p.codigo);
              return (
                <li key={p.codigo}>
                  {def?.nome ?? p.codigo} <span className="text-texto-suave">em {m?.nome ?? p.modulo}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <section>
        <h2 className="mb-2 text-lg font-semibold">Trocar senha</h2>
        <FormularioSenha />
      </section>
    </>
  );
}
