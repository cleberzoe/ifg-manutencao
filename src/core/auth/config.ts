import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import type { Provider } from "next-auth/providers";
import { z } from "zod";
import { db } from "@/core/db";
import { env, govbrHabilitado } from "@/core/env";
import { auditar } from "@/core/auditoria";
import { hashCpf, mascararCpf, normalizarCpf } from "@/core/cpf";
import { conferirSenha } from "./senha";
import { nivelDoGovBr, provedorGovBr, type PerfilGovBr } from "./govbr";
import { NivelConfiabilidade } from "@/generated/prisma/enums";

declare module "next-auth" {
  interface Session {
    /** Momento do login (ms). Comparado com Usuario.sessoesDesde. */
    entrouEm?: number;
  }
}

const MAX_TENTATIVAS = 5;
const BLOQUEIO_MIN = 15;

class ErroLogin extends CredentialsSignin {
  constructor(code: string) {
    super();
    this.code = code;
  }
}

const credenciais = z.object({
  email: z.string().trim().toLowerCase().email(),
  senha: z.string().min(1),
});

function provedores(): Provider[] {
  const lista: Provider[] = [];
  const e = env();
  if (govbrHabilitado()) {
    lista.push(provedorGovBr({ issuer: e.GOVBR_ISSUER, clientId: e.GOVBR_CLIENT_ID!, clientSecret: e.GOVBR_CLIENT_SECRET! }));
  }
  if (e.AUTH_LOCAL_LOGIN) {
    lista.push(
      Credentials({
        id: "local",
        name: "E-mail e senha",
        credentials: { email: { label: "E-mail" }, senha: { label: "Senha", type: "password" } },
        async authorize(raw) {
          const dados = credenciais.safeParse(raw);
          if (!dados.success) throw new ErroLogin("dados-invalidos");
          const u = await db.usuario.findUnique({ where: { email: dados.data.email } });
          if (!u || !u.senhaHash || !u.ativo) throw new ErroLogin("credenciais");
          if (u.bloqueadoAte && u.bloqueadoAte > new Date()) throw new ErroLogin("bloqueado");
          const ok = await conferirSenha(dados.data.senha, u.senhaHash);
          if (!ok) {
            const tentativas = u.tentativasFalhas + 1;
            await db.usuario.update({
              where: { id: u.id },
              data: {
                tentativasFalhas: tentativas >= MAX_TENTATIVAS ? 0 : tentativas,
                bloqueadoAte: tentativas >= MAX_TENTATIVAS ? new Date(Date.now() + BLOQUEIO_MIN * 60_000) : null,
              },
            });
            throw new ErroLogin(tentativas >= MAX_TENTATIVAS ? "bloqueado" : "credenciais");
          }
          await db.usuario.update({
            where: { id: u.id },
            data: { tentativasFalhas: 0, bloqueadoAte: null, ultimoAcessoEm: new Date() },
          });
          await auditar({ usuarioId: u.id, acao: "login", entidade: "core.usuario", entidadeId: u.id, dados: { via: "local" } });
          return { id: u.id, name: u.nome, email: u.email };
        },
      }),
    );
  }
  return lista;
}

/** Associa o login gov.br ao servidor cadastrado (pelo hash do CPF). */
async function vincularGovBr(perfil: PerfilGovBr): Promise<string | null> {
  const cpf = normalizarCpf(perfil.sub);
  const cpfHash = hashCpf(cpf);
  const nivel = nivelDoGovBr(perfil);
  const servidor = await db.servidor.findUnique({ where: { cpfHash } });
  if (!servidor || !servidor.ativo) return null;
  const usuario = await db.usuario.upsert({
    where: { cpfHash },
    create: {
      nome: perfil.name ?? servidor.nome,
      email: perfil.email?.toLowerCase() ?? null,
      cpfHash,
      cpfMascarado: mascararCpf(cpf),
      nivelConfiabilidade: nivel,
      servidorId: servidor.id,
      ultimoAcessoEm: new Date(),
    },
    update: { nivelConfiabilidade: nivel, servidorId: servidor.id, ultimoAcessoEm: new Date() },
  });
  await auditar({ usuarioId: usuario.id, acao: "login", entidade: "core.usuario", entidadeId: usuario.id, dados: { via: "govbr", nivel } });
  return usuario.id;
}

export const { handlers, auth, signIn, signOut } = NextAuth(() => ({
  providers: provedores(),
  session: { strategy: "jwt", maxAge: 60 * 60 * 10 },
  pages: { signIn: "/entrar", error: "/entrar" },
  trustHost: true,
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider === "govbr") {
        const id = await vincularGovBr(profile as unknown as PerfilGovBr);
        if (!id) return "/entrar?erro=nao-servidor";
        (account as Record<string, unknown>).usuarioId = id;
      }
      return true;
    },
    async jwt({ token, user, account }) {
      if (account?.provider === "govbr") token.uid = (account as Record<string, unknown>).usuarioId as string;
      else if (user?.id) token.uid = user.id;
      // Só no login: "iat" não serve, porque é refeito a cada renovação da sessão
      if (user || account) token.entrouEm = Date.now();
      return token;
    },
    async session({ session, token }) {
      if (token.uid) session.user.id = token.uid as string;
      session.entrouEm = typeof token.entrouEm === "number" ? token.entrouEm : 0;
      return session;
    },
  },
}));

export { NivelConfiabilidade };
