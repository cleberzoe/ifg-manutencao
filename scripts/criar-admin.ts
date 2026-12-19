/**
 * Cria (ou recupera) a conta de administrador em uma instalação nova.
 *   npm run criar-admin -- "Nome Completo" email@ifg.edu.br
 * Mostra uma senha provisória, que deve ser trocada no primeiro acesso.
 */
import "dotenv/config";
import { db } from "../src/core/db";
import { sincronizarPapeis } from "../src/core/modules/registro";
import { gerarHashSenha, senhaProvisoria } from "../src/core/auth/senha";

const [nome, email] = process.argv.slice(2);
if (!nome || !email) {
  console.error('Uso: npm run criar-admin -- "Nome Completo" email@ifg.edu.br');
  process.exit(1);
}
await sincronizarPapeis();
const senha = senhaProvisoria();
const servidor = await db.servidor.findFirst({ where: { email } }) ?? (await db.servidor.create({ data: { nome, email } }));
const u = await db.usuario.upsert({
  where: { email },
  create: { nome, email, servidorId: servidor.id, senhaHash: await gerarHashSenha(senha), trocarSenha: true },
  update: { senhaHash: await gerarHashSenha(senha), trocarSenha: true, ativo: true, bloqueadoAte: null, tentativasFalhas: 0 },
});
const papel = await db.papel.findUniqueOrThrow({ where: { codigo: "core:admin" } });
await db.permissaoModulo.upsert({
  where: { usuarioId_papelId: { usuarioId: u.id, papelId: papel.id } },
  create: { usuarioId: u.id, papelId: papel.id, modulo: "core" },
  update: {},
});
console.log(`Administrador pronto: ${email}\nSenha provisória: ${senha}`);
await db.$disconnect();
