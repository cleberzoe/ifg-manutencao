import Link from "next/link";
import { exigirUsuario } from "@/core/auth/sessao";
import { modulosAtivos, todosOsModulos } from "@/core/modules/registro";
import type { CartaoPainel } from "@/core/modules/types";
import { Aviso } from "@/ui/components/aviso";
import { TituloPagina } from "@/ui/components/titulo";
import { cn } from "@/core/util";

export default async function VisaoGeral() {
  const u = await exigirUsuario();
  const ativos = await modulosAtivos();
  const secoes: { id: string; nome: string; cartoes: CartaoPainel[] }[] = [];
  for (const m of todosOsModulos()) {
    if (!ativos.includes(m.id) || !m.cartoesPainel) continue;
    const cartoes = await m.cartoesPainel({ usuarioId: u.id, temPermissao: u.pode });
    if (cartoes.length) secoes.push({ id: m.id, nome: m.nome, cartoes });
  }
  const primeiroNome = u.nome.split(" ")[0];

  return (
    <>
      <TituloPagina titulo={`Olá, ${primeiroNome}`} descricao="Veja o que precisa da sua atenção hoje." />
      <div className="flex flex-col gap-6">
        {u.trocarSenha && (
          <Aviso tipo="alerta" titulo="Troque sua senha provisória">
            Você entrou com uma senha criada pelo administrador. <Link href="/painel/conta">Crie sua própria senha</Link>.
          </Aviso>
        )}
        {u.papeisBloqueados.length > 0 && (
          <Aviso tipo="alerta" titulo="Alguns papéis estão bloqueados">
            Sua conta gov.br precisa do nível prata ou ouro para atuar como equipe. Aumente o nível em gov.br e entre de novo.
          </Aviso>
        )}
        {secoes.map((s) => (
          <section key={s.id} aria-labelledby={`sec-${s.id}`}>
            <h2 id={`sec-${s.id}`} className="mb-3 text-lg font-semibold">
              {s.nome}
            </h2>
            <ul className="grid grid-cols-[repeat(auto-fit,minmax(10.5rem,1fr))] gap-3">
              {s.cartoes.map((c) => {
                const corpo = (
                  <>
                    <span className="text-sm text-texto-suave">{c.titulo}</span>
                    <span className="valor text-[2rem] leading-tight font-semibold tabular-nums">{c.valor}</span>
                    {c.descricao && <span className="text-sm text-texto-suave">{c.descricao}</span>}
                  </>
                );
                const classe = cn(
                  "flex h-full flex-col gap-1 rounded-lg cartao p-4 text-texto no-underline",
                  c.destaque === "perigo" && "border-perigo/45 bg-perigo-sutil/70 [&_.valor]:text-perigo",
                  c.destaque === "alerta" && "border-alerta/45 bg-alerta-sutil/70 [&_.valor]:text-alerta",
                  c.href && "cartao-link hover:border-primaria",
                );
                return (
                  <li key={c.titulo}>
                    {c.href ? (
                      <Link href={c.href} className={classe}>
                        {corpo}
                      </Link>
                    ) : (
                      <div className={classe}>{corpo}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {secoes.length === 0 && !u.trocarSenha && (
          <p className="text-texto-suave">Use o menu para chegar às áreas que você pode acessar.</p>
        )}
      </div>
    </>
  );
}
