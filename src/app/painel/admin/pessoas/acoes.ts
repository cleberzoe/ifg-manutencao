"use server";

import { revalidatePath } from "next/cache";
import { exigirPermissao } from "@/core/auth/sessao";
import { errosDoZod, type EstadoForm } from "@/core/acoes";
import { ErroValidacao } from "@/core/erros";
import { importarServidores, redefinirSenha, salvarPessoa, schemaPessoa } from "@/core/servidores/servico";
import { CsvServidorDirectory } from "@/core/servidores/directory";
import { buscarNoSuap, type ResultadoBusca } from "@/core/servidores/suap-copia";

export interface EstadoPessoa extends EstadoForm {
  senhaProvisoria?: string;
  servidorId?: string;
}

export async function salvarPessoaAcao(_: EstadoPessoa, form: FormData): Promise<EstadoPessoa> {
  const u = await exigirPermissao("core.usuario.gerenciar");
  const bruto = {
    servidorId: form.get("servidorId") || undefined,
    nome: form.get("nome"),
    email: form.get("email"),
    siape: form.get("siape"),
    setorId: form.get("setorId"),
    cargo: form.get("cargo"),
    campus: form.get("campus"),
    cpf: form.get("cpf"),
    ativo: form.get("ativo") !== "nao",
    papeis: form.getAll("papeis"),
  };
  const d = schemaPessoa.safeParse(bruto);
  if (!d.success) return { erros: errosDoZod(d.error) };
  // Ninguém tira o próprio papel de administrador (evita ficar sem acesso)
  if (d.data.servidorId && d.data.servidorId === u.servidorId && !d.data.papeis.includes("core:admin") && u.pode("core.usuario.gerenciar")) {
    return { erros: { papeis: "Você não pode remover o seu próprio papel de administrador." } };
  }
  try {
    const r = await salvarPessoa(d.data, u.id);
    revalidatePath("/painel/admin/pessoas");
    return { ok: true, mensagem: "Cadastro salvo.", senhaProvisoria: r.senhaProvisoria, servidorId: r.servidorId };
  } catch (e) {
    if (e instanceof ErroValidacao) return { erros: e.campos };
    throw e;
  }
}

export async function redefinirSenhaAcao(_: EstadoPessoa, form: FormData): Promise<EstadoPessoa> {
  const u = await exigirPermissao("core.usuario.gerenciar");
  const contaId = String(form.get("contaId") ?? "");
  const senha = await redefinirSenha(contaId, u.id);
  return { ok: true, senhaProvisoria: senha };
}

export async function importarCsvAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirPermissao("core.usuario.gerenciar");
  const arquivo = form.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: "Escolha um arquivo CSV." };
  if (arquivo.size > 2_000_000) return { erro: "O arquivo passa de 2 MB. Divida em partes menores." };
  const fonte = new CsvServidorDirectory(await arquivo.text());
  const r = await importarServidores(fonte, u.id);
  revalidatePath("/painel/admin/pessoas");
  const inval = fonte.invalidas.length
    ? ` ${fonte.invalidas.length} linha(s) ignorada(s): ${fonte.invalidas.slice(0, 5).map((i) => `linha ${i.linha} (${i.motivo})`).join(", ")}.`
    : "";
  return { ok: true, mensagem: `${r.criados} servidor(es) novo(s) e ${r.atualizados} atualizado(s).${inval}` };
}

export async function buscarNoSuapAcao(campus: string, texto: string, atualizar = false): Promise<ResultadoBusca> {
  await exigirPermissao("core.usuario.gerenciar");
  return buscarNoSuap({ campus: String(campus), texto: String(texto).slice(0, 100), atualizar: atualizar === true });
}
