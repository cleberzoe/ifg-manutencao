import { z } from "zod";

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
});

export type Env = z.infer<typeof schema>;

let cache: Env | undefined;

/** Variáveis de ambiente validadas (lidas na primeira chamada). */
export function env(): Env {
  cache ??= schema.parse(process.env);
  return cache;
}

export function govbrHabilitado(): boolean {
  const e = env();
  return Boolean(e.GOVBR_CLIENT_ID && e.GOVBR_CLIENT_SECRET);
}
