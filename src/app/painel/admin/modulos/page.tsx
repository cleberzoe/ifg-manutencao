import { revalidatePath } from "next/cache";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { auditar } from "@/core/auditoria";
import { modulosAtivos, todosOsModulos } from "@/core/modules/registro";
import { TituloPagina } from "@/ui/components/titulo";

export const metadata = { title: "Módulos" };

async function alternar(form: FormData) {
  "use server";
  const u = await exigirPermissao("core.modulo.gerenciar");
  const id = String(form.get("id"));
  const ativo = form.get("ativo") === "1";
  const m = todosOsModulos().find((x) => x.id === id);
  if (!m || m.id === "core" || m.emBreve) return;
  await db.moduloConfig.upsert({ where: { id }, create: { id, ativo, createdById: u.id }, update: { ativo } });
  await auditar({ usuarioId: u.id, acao: ativo ? "ativar" : "desativar", entidade: "core.modulo", entidadeId: id });
  revalidatePath("/painel", "layout");
}

export default async function Modulos() {
  await exigirPermissao("core.modulo.gerenciar");
  const ativos = await modulosAtivos();
  const modulos = todosOsModulos().filter((m) => m.id !== "core");
  return (
    <>
      <TituloPagina
        titulo="Módulos"
        descricao="Cada módulo é uma pasta em src/modules com um manifesto. Desativar um módulo esconde o menu e bloqueia as permissões dele, sem apagar dados."
      />
      <ul className="flex flex-col gap-3">
        {modulos.map((m) => {
          const ativo = ativos.includes(m.id);
          return (
            <li key={m.id} className="flex flex-wrap items-center gap-4 rounded-lg border border-borda bg-superficie p-4">
              <m.icone aria-hidden className="size-7 text-primaria" />
              <div className="min-w-60 flex-1">
                <p className="font-semibold">{m.nome}</p>
                <p className="text-sm text-texto-suave">{m.descricao}</p>
              </div>
              {m.emBreve ? (
                <span className="rounded-full bg-bg-sutil px-3 py-1 text-sm font-semibold">Em breve</span>
              ) : (
                <form action={alternar} className="flex items-center gap-3">
                  <span className="text-sm font-semibold">{ativo ? "Ativo" : "Desativado"}</span>
                  <input type="hidden" name="id" value={m.id} />
                  <input type="hidden" name="ativo" value={ativo ? "0" : "1"} />
                  <button type="submit" className="min-h-11 rounded-md border border-primaria px-4 font-semibold text-primaria">
                    {ativo ? "Desativar" : "Ativar"}<span className="sr-only"> {m.nome}</span>
                  </button>
                </form>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
