import { createHash, randomBytes } from "node:crypto";
import { db } from "@/core/db";
import { env } from "@/core/env";
import { auditar } from "@/core/auditoria";
import { enviarEmail, type Mensagem } from "@/core/email";
import { gerarHashSenha } from "./senha";

export const VALIDADE_MIN = 60;
/** E-mails por hora. O limite por rede é folgado porque o câmpus inteiro sai por poucos endereços. */
const MAX_POR_CONTA = 3;
const MAX_POR_REDE = 20;
const HORA_MS = 60 * 60_000;

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

const escaparHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function mensagemRedefinicao(nome: string, para: string, link: string): Mensagem {
  const intro = "Recebemos um pedido para redefinir a sua senha no Portal da Gerência de Administração do IFG Câmpus Senador Canedo.";
  const prazo = "O link vale por 1 hora e só pode ser usado uma vez.";
  const ignorar = "Se não foi você que pediu, ignore este e-mail. Sua senha continua a mesma.";
  const url = escaparHtml(link);
  return {
    para,
    assunto: "Redefinir a senha do Portal GEAD",
    texto: `Olá, ${nome}.\n\n${intro}\n\nPara criar uma nova senha, abra:\n${link}\n\n${prazo}\n\n${ignorar}\n`,
    html: `<!doctype html><html lang="pt-BR"><body style="margin:0;padding:24px;background:#f4f5f4;font-family:Arial,Helvetica,sans-serif;color:#1c1f1d">
<div style="max-width:520px;margin:0 auto;padding:28px;background:#fff;border-top:4px solid #2F9E41">
<h1 style="margin:0 0 16px;font-size:20px">Redefinir a senha</h1>
<p style="line-height:1.5">Olá, ${escaparHtml(nome)}.</p>
<p style="line-height:1.5">${intro}</p>
<p style="margin:24px 0"><a href="${url}" style="display:inline-block;padding:12px 20px;background:#1F6C2F;color:#fff;font-weight:bold;text-decoration:none;border-radius:6px">Criar nova senha</a></p>
<p style="line-height:1.5">${prazo}</p>
<p style="line-height:1.5">${ignorar}</p>
<p style="font-size:13px;line-height:1.5;color:#555">Se o botão não abrir, copie este endereço no navegador:<br><span style="word-break:break-all">${url}</span></p>
</div></body></html>`,
  };
}

/**
 * Envia o link se o e-mail for de uma conta ativa com senha. Não informa a quem chama se a conta
 * existe: a tela mostra sempre a mesma resposta.
 */
export async function pedirRedefinicao(email: string, ipHash: string | null) {
  const u = await db.usuario.findUnique({ where: { email } });
  if (!u?.email || !u.ativo || !u.senhaHash) return;

  const agora = Date.now();
  const umaHora = new Date(agora - HORA_MS);
  await db.redefinicaoSenha.deleteMany({ where: { createdAt: { lt: new Date(agora - 24 * HORA_MS) } } });
  const [daConta, daRede] = await Promise.all([
    db.redefinicaoSenha.count({ where: { usuarioId: u.id, createdAt: { gt: umaHora } } }),
    ipHash ? db.redefinicaoSenha.count({ where: { ipHash, createdAt: { gt: umaHora } } }) : 0,
  ]);
  if (daConta >= MAX_POR_CONTA || daRede >= MAX_POR_REDE) {
    console.warn("[email] Pedido de redefinição de senha acima do limite por hora");
    return;
  }

  const token = randomBytes(32).toString("base64url");
  const pedido = await db.redefinicaoSenha.create({
    data: { usuarioId: u.id, tokenHash: hashToken(token), ipHash, expiraEm: new Date(agora + VALIDADE_MIN * 60_000) },
  });
  const link = new URL("/redefinir-senha", env().APP_URL);
  link.searchParams.set("codigo", token);
  try {
    await enviarEmail(mensagemRedefinicao(u.nome, u.email, link.toString()));
  } catch (e) {
    // Não chegou: o pedido não conta no limite, para a pessoa poder tentar de novo
    await db.redefinicaoSenha.delete({ where: { id: pedido.id } }).catch(() => {});
    throw e;
  }
  await auditar({ usuarioId: u.id, acao: "pedir-redefinicao-senha", entidade: "core.usuario", entidadeId: u.id });
}

const valido = (token: string) => ({ tokenHash: hashToken(token), usadoEm: null, expiraEm: { gt: new Date() }, usuario: { ativo: true } });

/** Confere o link sem gastá-lo (programas de e-mail costumam abrir links sozinhos). */
export async function linkValido(token: string): Promise<boolean> {
  return (await db.redefinicaoSenha.count({ where: valido(token) })) > 0;
}

/** Grava a nova senha e encerra os logins anteriores. Devolve false se o link não vale mais. */
export async function concluirRedefinicao(token: string, senha: string): Promise<boolean> {
  if (!(await linkValido(token))) return false;
  const senhaHash = await gerarHashSenha(senha);
  return db.$transaction(async (tx) => {
    // Marca e confere numa operação só: dois envios ao mesmo tempo não usam o mesmo link
    const { count } = await tx.redefinicaoSenha.updateMany({ where: valido(token), data: { usadoEm: new Date() } });
    if (count === 0) return false;
    const { usuarioId } = await tx.redefinicaoSenha.findUniqueOrThrow({ where: { tokenHash: hashToken(token) } });
    await tx.usuario.update({
      where: { id: usuarioId },
      data: { senhaHash, trocarSenha: false, tentativasFalhas: 0, bloqueadoAte: null, sessoesDesde: new Date() },
    });
    await cancelarRedefinicoes(usuarioId, tx);
    await auditar({ usuarioId, acao: "redefinir-senha", entidade: "core.usuario", entidadeId: usuarioId, dados: { via: "email" } }, tx);
    return true;
  });
}

/** Invalida os links ainda não usados de uma conta. Continuam contando no limite por hora. */
export async function cancelarRedefinicoes(usuarioId: string, tx: Pick<typeof db, "redefinicaoSenha"> = db) {
  await tx.redefinicaoSenha.updateMany({ where: { usuarioId, usadoEm: null }, data: { usadoEm: new Date() } });
}
