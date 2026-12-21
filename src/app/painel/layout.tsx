import Link from "next/link";
import { Bell, LayoutDashboard, LogOut, Menu, UserRound } from "lucide-react";
import { db } from "@/core/db";
import { IndicadorConexao, ProvedorTempoReal } from "@/ui/tempo-real";
import { modoTempoReal } from "@/core/tempo-real";
import { exigirUsuario } from "@/core/auth/sessao";
import { signOut } from "@/core/auth/config";
import { modulosAtivos, todosOsModulos } from "@/core/modules/registro";
import { Marca } from "@/ui/layout/marca";
import { MenuLateral, type GrupoMenu } from "@/ui/layout/menu-lateral";
import { Preferencias } from "@/ui/layout/preferencias";

export default async function LayoutPainel({ children }: { children: React.ReactNode }) {
  const u = await exigirUsuario();
  const ativos = await modulosAtivos();

  const grupos: GrupoMenu[] = [
    { id: "inicio", nome: "Início", itens: [{ rotulo: "Visão geral", href: "/painel", icone: <LayoutDashboard aria-hidden className="size-5" /> }] },
  ];
  for (const m of todosOsModulos()) {
    if (!ativos.includes(m.id)) continue;
    const itens = m.menu
      .filter((i) => !i.permissao || u.pode(i.permissao))
      .map((i) => ({ rotulo: i.rotulo, href: i.href, icone: <i.icone aria-hidden className="size-5" /> }));
    if (itens.length) grupos.push({ id: m.id, nome: m.nome, itens });
  }
  // Módulos "em breve" aparecem para quem administra o sistema
  const emBreve = todosOsModulos().filter((m) => m.emBreve);
  if (emBreve.length && u.pode("core.modulo.gerenciar")) {
    grupos.push({
      id: "em-breve",
      nome: "Em breve",
      itens: emBreve.map((m) => ({ rotulo: m.nome, href: m.rotaBase, icone: <m.icone aria-hidden className="size-5" /> })),
    });
  }

  const naoLidas = await db.notificacao.count({ where: { usuarioId: u.id, lidaEm: null } });

  async function sair() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  return (
    <ProvedorTempoReal usuarioId={u.id} modo={modoTempoReal()}>
    <div className="min-h-dvh bg-bg-sutil">
      <header className="sticky top-0 z-30 border-b border-borda bg-superficie/90 backdrop-blur">
        <div className="h-0.5 bg-ifg-verde" aria-hidden />
        <div className="flex items-center gap-3 px-4 py-2">
          <details className="group lg:hidden">
            <summary className="flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center rounded-md hover:bg-bg-sutil">
              <Menu aria-hidden className="size-6" />
              <span className="sr-only">Abrir menu</span>
            </summary>
            <div className="fixed inset-x-0 top-[58px] bottom-0 overflow-y-auto border-t border-borda bg-superficie p-4">
              <MenuLateral grupos={grupos} />
            </div>
          </details>
          <Link href="/painel" className="no-underline">
            <Marca className="h-10 w-auto" />
          </Link>
          <span className="hidden border-l border-borda pl-3 text-sm text-texto-suave sm:inline">Gerência de Administração</span>
          <div className="ml-auto flex items-center gap-1">
            <span className="mr-2 hidden sm:inline"><IndicadorConexao /></span>
            <Link
              href="/painel/notificacoes"
              className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-texto no-underline hover:bg-bg-sutil"
            >
              <Bell aria-hidden className="size-5" />
              <span className="sr-only">Notificações{naoLidas ? `: ${naoLidas} não lidas` : ""}</span>
              {naoLidas > 0 && (
                <span aria-hidden className="absolute top-1 right-1 min-w-5 rounded-full bg-vermelho-700 px-1 text-center text-xs font-semibold text-white">
                  {naoLidas > 99 ? "99+" : naoLidas}
                </span>
              )}
            </Link>
            <Preferencias />
            <Link
              href="/painel/conta"
              className="inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-texto no-underline hover:bg-bg-sutil"
            >
              <UserRound aria-hidden className="size-5" />
              <span className="hidden max-w-40 truncate md:inline">{u.nome}</span>
              <span className="sr-only md:hidden">Minha conta</span>
            </Link>
            <form action={sair}>
              <button type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-md px-3 hover:bg-bg-sutil">
                <LogOut aria-hidden className="size-5" />
                <span className="hidden md:inline">Sair</span>
                <span className="sr-only md:hidden">Sair</span>
              </button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto flex max-w-[1400px]">
        <aside className="sticky top-[58px] hidden h-[calc(100dvh-58px)] w-60 shrink-0 overflow-y-auto border-r border-borda px-3 py-6 lg:block">
          <MenuLateral grupos={grupos} />
        </aside>
        <main id="conteudo" className="min-w-0 flex-1 p-4 sm:p-6 lg:px-10 lg:py-8">
          {children}
        </main>
      </div>
    </div>
    </ProvedorTempoReal>
  );
}
