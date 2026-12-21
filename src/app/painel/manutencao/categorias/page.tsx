import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/core/db";
import { exigirPermissao } from "@/core/auth/sessao";
import { auditar } from "@/core/auditoria";
import { TituloPagina } from "@/ui/components/titulo";
import { IconeNome, ICONES } from "@/ui/icones";
import { P } from "@/modules/manutencao/permissoes";
import { PRAZO_PADRAO_HORAS, PRIORIDADES, ROTULO_PRIORIDADE } from "@/modules/manutencao/regras";
import type { Prioridade } from "@/generated/prisma/enums";

export const metadata = { title: "Categorias e prazos" };

const campo = "min-h-11 rounded-md border border-borda-controle bg-superficie px-2";

async function salvarCategoria(form: FormData) {
  "use server";
  const u = await exigirPermissao(P.configurar);
  const d = z
    .object({ id: z.string().optional(), nome: z.string().trim().min(2), icone: z.string(), ajuda: z.string().trim().optional(), ordem: z.coerce.number().int(), ativo: z.string().optional() })
    .safeParse(Object.fromEntries(form));
  if (!d.success) return;
  const dados = { nome: d.data.nome, icone: d.data.icone, ajuda: d.data.ajuda || null, ordem: d.data.ordem, ativo: d.data.ativo === "on" };
  const c = d.data.id
    ? await db.categoria.update({ where: { id: d.data.id }, data: dados })
    : await db.categoria.create({ data: { ...dados, slug: d.data.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + Date.now().toString(36), createdById: u.id } });
  await auditar({ usuarioId: u.id, acao: "salvar", entidade: "manutencao.categoria", entidadeId: c.id, dados });
  revalidatePath("/painel/manutencao/categorias");
}

async function salvarPrazos(form: FormData) {
  "use server";
  const u = await exigirPermissao(P.configurar);
  const categoriaId = String(form.get("categoriaId") ?? "") || null;
  for (const p of PRIORIDADES) {
    const v = String(form.get(p) ?? "").trim();
    const atual = await db.prazoAtendimento.findFirst({ where: { categoriaId, prioridade: p } });
    if (!v) {
      if (atual && categoriaId) await db.prazoAtendimento.delete({ where: { id: atual.id } });
      continue;
    }
    const horas = Math.max(1, Math.min(2000, Math.round(Number(v))));
    if (atual) await db.prazoAtendimento.update({ where: { id: atual.id }, data: { horas } });
    else await db.prazoAtendimento.create({ data: { categoriaId, prioridade: p as Prioridade, horas, createdById: u.id } });
  }
  await auditar({ usuarioId: u.id, acao: "prazos", entidade: "manutencao.prazo", entidadeId: categoriaId });
  revalidatePath("/painel/manutencao/categorias");
}

export default async function Categorias() {
  await exigirPermissao(P.configurar);
  const [categorias, prazos] = await Promise.all([db.categoria.findMany({ orderBy: { ordem: "asc" } }), db.prazoAtendimento.findMany()]);
  const prazo = (cat: string | null, p: Prioridade) => prazos.find((x) => x.categoriaId === cat && x.prioridade === p)?.horas;
  return (
    <>
      <TituloPagina titulo="Categorias e prazos" descricao="Os botões do formulário público e o prazo de atendimento (em horas) por prioridade." />
      <section className="mb-8 rounded-lg border border-borda bg-superficie p-4">
        <h2 className="mb-2 font-semibold">Prazos padrão (horas)</h2>
        <form action={salvarPrazos} className="flex flex-wrap items-end gap-3">
          {PRIORIDADES.map((p) => (
            <label key={p} className="flex flex-col gap-1 text-sm font-semibold">
              {ROTULO_PRIORIDADE[p]}
              <input name={p} type="number" min={1} defaultValue={prazo(null, p) ?? PRAZO_PADRAO_HORAS[p]} className={`${campo} w-24`} />
            </label>
          ))}
          <button type="submit" className="min-h-11 rounded-md bg-primaria px-4 font-semibold text-primaria-texto">Salvar prazos padrão</button>
        </form>
      </section>
      <ul className="flex flex-col gap-4">
        {[...categorias, null].map((c) => (
          <li key={c?.id ?? "nova"} className="rounded-lg border border-borda bg-superficie p-4">
            <h2 className="mb-3 flex items-center gap-2 font-semibold">
              {c ? <IconeNome nome={c.icone} aria-hidden className="size-6" /> : null}
              {c ? c.nome : "Nova categoria"}
              {c && !c.ativo && <span className="text-sm font-normal text-texto-suave">(oculta no formulário)</span>}
            </h2>
            <form action={salvarCategoria} className="flex flex-wrap items-end gap-3">
              {c && <input type="hidden" name="id" value={c.id} />}
              <label className="flex flex-col gap-1 text-sm font-semibold">Nome<input name="nome" required defaultValue={c?.nome} className={campo} /></label>
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Ícone
                <select name="icone" defaultValue={c?.icone ?? "Wrench"} className={campo}>
                  {Object.keys(ICONES).map((i) => <option key={i} value={i}>{i}</option>)}
                </select>
              </label>
              <label className="flex min-w-64 flex-1 flex-col gap-1 text-sm font-semibold">Exemplos mostrados<input name="ajuda" defaultValue={c?.ajuda ?? ""} className={campo} /></label>
              <label className="flex flex-col gap-1 text-sm font-semibold">Ordem<input name="ordem" type="number" defaultValue={c?.ordem ?? categorias.length} className={`${campo} w-20`} /></label>
              <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="ativo" defaultChecked={c?.ativo ?? true} className="size-5 accent-[var(--primaria)]" /> Aparece no formulário</label>
              <button type="submit" className="min-h-11 rounded-md border border-primaria px-4 font-semibold text-primaria">{c ? "Salvar" : "Criar categoria"}</button>
            </form>
            {c && (
              <form action={salvarPrazos} className="mt-3 flex flex-wrap items-end gap-3 border-t border-borda pt-3">
                <input type="hidden" name="categoriaId" value={c.id} />
                <span className="w-full text-sm text-texto-suave">Prazos próprios desta categoria (em branco = usa o padrão)</span>
                {PRIORIDADES.map((p) => (
                  <label key={p} className="flex flex-col gap-1 text-sm font-semibold">
                    {ROTULO_PRIORIDADE[p]}
                    <input name={p} type="number" min={1} defaultValue={prazo(c.id, p)} placeholder={String(prazo(null, p) ?? PRAZO_PADRAO_HORAS[p])} className={`${campo} w-24`} />
                  </label>
                ))}
                <button type="submit" className="min-h-11 rounded-md border border-primaria px-4 font-semibold text-primaria">Salvar prazos</button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
