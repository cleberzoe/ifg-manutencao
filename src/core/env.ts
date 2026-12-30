import { z } from "zod";

/** Texto opcional: ausente ou vazio (como no .env.example) usa o padrão. */
const textoComPadrao = (padrao: string) =>
  z
    .string()
    .optional()
    .transform((v) => v?.trim() || padrao);

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  /** Na Vercel, se não for definido, usa o endereço de produção do projeto. */
  APP_URL: z
    .string()
    .url()
    .default(process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
  CPF_PEPPER: z.string().min(8, "Defina CPF_PEPPER com pelo menos 8 caracteres"),
  /** Login local com e-mail e senha. Ligado por padrão; desligue quando o gov.br estiver ativo. */
  AUTH_LOCAL_LOGIN: z
    .string()
    .optional()
    .transform((v) => v !== "false" && v !== "0"),
  GOVBR_ISSUER: z.string().url().default("https://sso.staging.acesso.gov.br/"),
  GOVBR_CLIENT_ID: z.string().optional(),
  GOVBR_CLIENT_SECRET: z.string().optional(),
  /** Envio de e-mails (link para redefinir a senha). Sem usuário e senha, fica desligado. */
  SMTP_HOST: textoComPadrao("smtp.gmail.com"),
  SMTP_PORT: textoComPadrao("465").pipe(z.coerce.number<string>().int().positive()),
  SMTP_USUARIO: z.string().trim().optional(),
  SMTP_SENHA: z.string().trim().optional(),
  /** Busca de servidores no SUAP. Use o token OU usuário e senha de uma conta de serviço. */
  SUAP_URL: textoComPadrao("https://suap.ifg.edu.br").transform((v) => v.replace(/\/+$/, "")),
  SUAP_TOKEN: z.string().trim().optional(),
  SUAP_USUARIO: z.string().trim().optional(),
  SUAP_SENHA: z.string().optional(),
  /** Sigla do câmpus já marcado na busca. Sem ela, vale a unidade com "Senador Canedo" no nome. */
  SUAP_CAMPUS: z.string().trim().optional(),
  /** Endereço que aparece como remetente. Padrão: o próprio SMTP_USUARIO. */
  EMAIL_REMETENTE: z.string().trim().optional(),
});

export type Env = z.infer<typeof schema>;

let cache: Env | undefined;

/** Variáveis de ambiente validadas (lidas na primeira chamada). */
export function env(): Env {
  cache ??= schema.parse(process.env);
  return cache;
}

export function emailHabilitado(): boolean {
  const e = env();
  return Boolean(e.SMTP_USUARIO && e.SMTP_SENHA);
}

export function suapHabilitado(): boolean {
  const e = env();
  return Boolean(e.SUAP_TOKEN || (e.SUAP_USUARIO && e.SUAP_SENHA));
}

export function govbrHabilitado(): boolean {
  const e = env();
  return Boolean(e.GOVBR_CLIENT_ID && e.GOVBR_CLIENT_SECRET);
}
