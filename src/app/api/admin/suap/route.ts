import { usuarioAtual } from "@/core/auth/sessao";
import { ErroSuap } from "@/core/servidores/suap";
import { receberLista, schemaLista } from "@/core/servidores/suap-copia";

/** Usado pela extensão do Chrome (pasta extensao/), de dentro de uma aba do próprio portal. */
async function acesso(): Promise<{ id: string } | Response> {
  const u = await usuarioAtual();
  if (!u) return Response.json({ erro: "Entre no portal." }, { status: 401 });
  if (!u.pode("core.usuario.gerenciar")) return Response.json({ erro: "Sem permissão." }, { status: 403 });
  return u;
}

export async function GET() {
  const u = await acesso();
  return u instanceof Response ? u : Response.json({ ok: true });
}

export async function POST(req: Request) {
  // Só JSON: um formulário de outro site não consegue mandar esse tipo com o login da pessoa
  if (!req.headers.get("content-type")?.startsWith("application/json")) return Response.json({ erro: "Formato inválido." }, { status: 415 });
  const u = await acesso();
  if (u instanceof Response) return u;
  const d = schemaLista.safeParse(await req.json().catch(() => null));
  if (!d.success) return Response.json({ erro: "O portal não reconheceu a lista. Atualize a extensão." }, { status: 400 });
  try {
    return Response.json(await receberLista(d.data, u.id));
  } catch (e) {
    if (e instanceof ErroSuap) return Response.json({ erro: e.message }, { status: 422 });
    throw e;
  }
}
