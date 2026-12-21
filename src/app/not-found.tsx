import Link from "next/link";

export default function NaoEncontrado() {
  return (
    <main id="conteudo" className="mx-auto max-w-xl p-8">
      <h1 className="text-2xl font-semibold">Página não encontrada</h1>
      <p className="mt-2 text-texto-suave">O endereço pode ter mudado ou estar incompleto.</p>
      <p className="mt-4">
        <Link href="/">Ir para a página inicial</Link>
      </p>
    </main>
  );
}
