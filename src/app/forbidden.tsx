import Link from "next/link";

export default function Proibido() {
  return (
    <main id="conteudo" className="mx-auto max-w-xl p-8">
      <h1 className="text-2xl font-semibold">Você não tem acesso a esta página</h1>
      <p className="mt-2 text-texto-suave">
        Seu perfil não inclui esta área. Se você precisa dela para o seu trabalho, peça ao administrador do sistema para
        ajustar seus papéis.
      </p>
      <p className="mt-4">
        <Link href="/painel">Voltar ao início</Link>
      </p>
    </main>
  );
}
