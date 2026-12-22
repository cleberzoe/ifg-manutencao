import Link from "next/link";
import { Marca } from "./marca";
import { Preferencias } from "./preferencias";

export function CabecalhoPublico() {
  return (
    <header className="barra">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-2">
        <Link href="/" className="no-underline" aria-label="Página inicial – Gerência de Administração">
          <Marca className="h-11 w-auto" />
        </Link>
        <Preferencias />
      </div>
    </header>
  );
}

export function RodapePublico() {
  return (
    <footer className="mt-16">
      <div className="separador mx-auto max-w-3xl" aria-hidden />
      <div className="mx-auto flex max-w-3xl flex-col gap-2 px-4 py-6 text-sm text-texto-suave">
        <p>
          Gerência de Administração (GEAD) – IFG Câmpus Senador Canedo
        </p>
        <p className="flex flex-wrap gap-x-4 gap-y-1">
          <Link href="/privacidade">Privacidade</Link>
          <Link href="/acompanhar">Acompanhar um aviso</Link>
          <Link href="/entrar">Acesso da equipe</Link>
        </p>
      </div>
    </footer>
  );
}
