import type { OIDCConfig } from "next-auth/providers";
import { NivelConfiabilidade } from "@/generated/prisma/enums";

/**
 * Login Único gov.br (OpenID Connect, Authorization Code + PKCE S256).
 * Roteiro: https://acesso.gov.br/roteiro-tecnico/iniciarintegracao.html
 * Homologação: https://sso.staging.acesso.gov.br/  |  Produção: GOVBR_ISSUER
 *
 * Fica desligado até o órgão obter client_id/secret no portal gov.br.
 */
export interface PerfilGovBr {
  sub: string; // CPF
  name?: string;
  email?: string;
  email_verified?: boolean;
  picture?: string;
  reliability_info?: { level?: string };
  amr?: string[];
}

export function nivelDoGovBr(perfil: Pick<PerfilGovBr, "reliability_info">): NivelConfiabilidade {
  switch ((perfil.reliability_info?.level ?? "").toLowerCase()) {
    case "gold":
      return NivelConfiabilidade.OURO;
    case "silver":
      return NivelConfiabilidade.PRATA;
    default:
      return NivelConfiabilidade.BRONZE;
  }
}

export function provedorGovBr(opts: { issuer: string; clientId: string; clientSecret: string }): OIDCConfig<PerfilGovBr> {
  return {
    id: "govbr",
    name: "gov.br",
    type: "oidc",
    issuer: opts.issuer,
    clientId: opts.clientId,
    clientSecret: opts.clientSecret,
    checks: ["pkce", "state", "nonce"],
    authorization: { params: { scope: "openid email profile govbr_confiabilidades_idtoken" } },
    profile(p) {
      return { id: p.sub, name: p.name ?? null, email: p.email ?? null, image: p.picture ?? null };
    },
  };
}
