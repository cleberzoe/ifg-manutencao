import { z } from "zod";
import { db } from "@/core/db";
import { auditar } from "@/core/auditoria";
import { cpfValido } from "@/core/cpf";
import { gerarHashSenha, senhaProvisoria } from "@/core/auth/senha";
import { cancelarRedefinicoes } from "@/core/auth/redefinicao";
import { ErroValidacao } from "@/core/erros";
import { protegerCpf, type ServidorDirectory } from "./directory";

const vazioParaNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

export const schemaPessoa = z.object({
  servidorId: z.string().optional(),
  nome: z.string().trim().min(3, "Informe o nome completo."),
  email: z.string().trim().toLowerCase().email("Informe um e-mail válido. Ele é usado para entrar no sistema."),
  siape: z.preprocess(vazioParaNull, z.string().trim().regex(/^\d{5,8}$/, "O SIAPE tem só números (5 a 8 dígitos).").nullable()),
  setorId: z.preprocess(vazioParaNull, z.string().nullable()),
  cargo: z.preprocess(vazioParaNull, z.string().trim().nullable()),
  campus: z.preprocess(vazioParaNull, z.string().trim().max(120).nullable()),
  cpf: z.preprocess(
    vazioParaNull,
    z
      .string()
      .refine(cpfValido, "CPF inválido. Confira os números ou deixe em branco.")
      .nullable(),
  ),
  ativo: z.boolean().default(true),
  papeis: z.array(z.string()).default([]),
});

export type EntradaPessoa = z.infer<typeof schemaPessoa>;

/**
 * Cadastra ou atualiza um servidor e sua conta de acesso.
 * Na criação, gera uma senha provisória que é mostrada uma única vez.
 */
export async function salvarPessoa(d: EntradaPessoa, usuarioId: string): Promise<{ servidorId: string; senhaProvisoria?: string }> {
  const cpf = d.cpf ? protegerCpf(d.cpf) : null;
  const atual = d.servidorId
    ? await db.servidor.findUnique({ where: { id: d.servidorId }, include: { usuario: true } })
    : null;
  if (d.servidorId && !atual) throw new ErroValidacao({ nome: "Este cadastro não existe mais." });

  const emailEmUso = await db.usuario.findUnique({ where: { email: d.email } });
  if (emailEmUso && emailEmUso.id !== atual?.usuario?.id) throw new ErroValidacao({ email: "Este e-mail já é usado por outra pessoa." });
  if (d.siape) {
    const s = await db.servidor.findUnique({ where: { siape: d.siape } });
    if (s && s.id !== atual?.id) throw new ErroValidacao({ siape: "Este SIAPE já está cadastrado." });
  }
  if (cpf?.cpfHash) {
    const s = await db.servidor.findUnique({ where: { cpfHash: cpf.cpfHash } });
    if (s && s.id !== atual?.id) throw new ErroValidacao({ cpf: "Este CPF já está cadastrado." });
  }

  const papeisValidos = await db.papel.findMany({ where: { codigo: { in: d.papeis } } });
  let senha: string | undefined;

  const servidorId = await db.$transaction(async (tx) => {
    const dadosServidor = {
      nome: d.nome,
      email: d.email,
      siape: d.siape,
      setorId: d.setorId,
      cargo: d.cargo,
      campus: d.campus,
      ativo: d.ativo,
      ...(cpf ?? {}),
    };
    const servidor = atual
      ? await tx.servidor.update({ where: { id: atual.id }, data: dadosServidor })
      : await tx.servidor.create({ data: { ...dadosServidor, createdById: usuarioId } });

    let contaId = atual?.usuario?.id;
    if (contaId) {
      await tx.usuario.update({
        where: { id: contaId },
        data: { nome: d.nome, email: d.email, ativo: d.ativo, ...(cpf ?? {}) },
      });
      // Um link enviado ao endereço antigo não pode mais trocar a senha
      if (atual?.usuario?.email !== d.email) await cancelarRedefinicoes(contaId, tx);
    } else {
      senha = senhaProvisoria();
      const conta = await tx.usuario.create({
        data: {
          nome: d.nome,
          email: d.email,
          servidorId: servidor.id,
          senhaHash: await gerarHashSenha(senha),
          trocarSenha: true,
          ativo: d.ativo,
          createdById: usuarioId,
          ...(cpf ?? {}),
        },
      });
      contaId = conta.id;
    }

    // Papéis: substitui o conjunto atual pelo marcado no formulário
    await tx.permissaoModulo.deleteMany({ where: { usuarioId: contaId, papelId: { notIn: papeisValidos.map((p) => p.id) } } });
    for (const p of papeisValidos) {
      await tx.permissaoModulo.upsert({
        where: { usuarioId_papelId: { usuarioId: contaId, papelId: p.id } },
        create: { usuarioId: contaId, papelId: p.id, modulo: p.modulo, createdById: usuarioId },
        update: {},
      });
    }
    await auditar(
      {
        usuarioId,
        acao: atual ? "atualizar" : "criar",
        entidade: "core.servidor",
        entidadeId: servidor.id,
        dados: { nome: d.nome, email: d.email, siape: d.siape, ativo: d.ativo, papeis: papeisValidos.map((p) => p.codigo) },
      },
      tx,
    );
    return servidor.id;
  });
  return { servidorId, senhaProvisoria: senha };
}

export async function redefinirSenha(contaId: string, usuarioId: string): Promise<string> {
  const senha = senhaProvisoria();
  await db.usuario.update({
    where: { id: contaId },
    data: { senhaHash: await gerarHashSenha(senha), trocarSenha: true, tentativasFalhas: 0, bloqueadoAte: null },
  });
  await cancelarRedefinicoes(contaId);
  await auditar({ usuarioId, acao: "redefinir-senha", entidade: "core.usuario", entidadeId: contaId });
  return senha;
}

/** Importa servidores de uma fonte (CSV, SUAP…). Atualiza pelo CPF ou SIAPE. Não cria contas. */
export async function importarServidores(fonte: ServidorDirectory, usuarioId: string) {
  const registros = await fonte.listar();
  const setores = new Map((await db.setor.findMany()).map((s) => [s.sigla, s.id]));
  let criados = 0;
  let atualizados = 0;
  for (const r of registros) {
    const cpf = protegerCpf(r.cpf);
    let setorId: string | null = null;
    if (r.setor) {
      setorId = setores.get(r.setor) ?? null;
      if (!setorId) {
        const s = await db.setor.create({ data: { sigla: r.setor, nome: r.setor, createdById: usuarioId } });
        setores.set(r.setor, s.id);
        setorId = s.id;
      }
    }
    const existente = await db.servidor.findFirst({
      where: { OR: [cpf.cpfHash ? { cpfHash: cpf.cpfHash } : {}, r.siape ? { siape: r.siape } : {}].filter((o) => Object.keys(o).length) },
    });
    const dados = { nome: r.nome, siape: r.siape ?? null, email: r.email ?? null, cargo: r.cargo ?? null, setorId, ...(r.cpf ? cpf : {}) };
    if (existente && (cpf.cpfHash || r.siape)) {
      await db.servidor.update({ where: { id: existente.id }, data: dados });
      atualizados++;
    } else {
      await db.servidor.create({ data: { ...dados, createdById: usuarioId } });
      criados++;
    }
  }
  await auditar({ usuarioId, acao: "importar", entidade: "core.servidor", dados: { fonte: fonte.nome, criados, atualizados } });
  return { criados, atualizados };
}
