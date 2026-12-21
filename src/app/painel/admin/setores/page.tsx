import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { auditar } from "@/core/auditoria";
import { TituloPagina } from "@/ui/components/titulo";

export const metadata = { title: "Setores" };

const schema = z.object({ sigla: z.string().trim().min(2).max(15).toUpperCase(), nome: z.string().trim().min(3) });

async function criarSetor(form: FormData) {
  "use server";
  const u = await exigirPermissao("core.usuario.gerenciar");
  const d = schema.safeParse(Object.fromEntries(form));
  if (!d.success) return;
  const s = await db.setor.upsert({ where: { sigla: d.data.sigla }, create: { ...d.data, createdById: u.id }, update: { nome: d.data.nome } });
  await auditar({ usuarioId: u.id, acao: "salvar", entidade: "core.setor", entidadeId: s.id, dados: d.data });
  revalidatePath("/painel/admin/setores");
}

export default async function Setores() {
  await exigirPermissao("core.usuario.gerenciar");
  const setores = await db.setor.findMany({ orderBy: { sigla: "asc" }, include: { _count: { select: { servidores: true } } } });
  return (
    <>
      <TituloPagina titulo="Setores" descricao="Usados no cadastro de servidores e, no futuro, em contratos e orçamento." />
      <form action={criarSetor} className="mb-6 flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="sigla" className="font-semibold">Sigla</label>
          <input id="sigla" name="sigla" required minLength={2} maxLength={15} className="min-h-11 w-32 rounded-md border border-borda-controle bg-superficie px-3 uppercase" />
        </div>
        <div className="flex min-w-64 flex-1 flex-col gap-1">
          <label htmlFor="nome" className="font-semibold">Nome</label>
          <input id="nome" name="nome" required minLength={3} className="min-h-11 rounded-md border border-borda-controle bg-superficie px-3" />
        </div>
        <button type="submit" className="min-h-11 rounded-md bg-primaria px-4 font-semibold text-primaria-texto">Salvar setor</button>
      </form>
      <p className="mb-2 text-sm text-texto-suave">Para mudar o nome de um setor, salve de novo com a mesma sigla.</p>
      <ul className="divide-y divide-borda rounded-lg border border-borda bg-superficie">
        {setores.map((s) => (
          <li key={s.id} className="flex justify-between gap-4 px-4 py-3">
            <span><strong>{s.sigla}</strong> – {s.nome}</span>
            <span className="text-sm text-texto-suave">{s._count.servidores} servidor(es)</span>
          </li>
        ))}
        {setores.length === 0 && <li className="px-4 py-3 text-texto-suave">Nenhum setor cadastrado.</li>}
      </ul>
    </>
  );
}
