import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacidade" };

export default function Privacidade() {
  return (
    <article className="flex max-w-prose flex-col gap-4">
      <h1 className="text-[1.75rem] font-semibold tracking-tight">Como tratamos seus dados</h1>
      <p>
        Este sistema da Gerência de Administração do IFG Câmpus Senador Canedo recebe avisos sobre problemas nos espaços do câmpus. Seguimos a Lei Geral de
        Proteção de Dados (Lei nº 13.709/2018) e coletamos só o necessário.
      </p>
      <h2 className="text-xl font-semibold">O que coletamos ao avisar um problema</h2>
      <ul className="list-disc pl-6">
        <li>O local, o tipo do problema, a descrição e as fotos que você enviar.</li>
        <li>Seu nome e contato, só se você quiser informar para receber retorno.</li>
        <li>Um código derivado do endereço de internet do aparelho, que muda todo dia, para evitar abusos. O endereço em si não é guardado.</li>
      </ul>
      <h2 className="text-xl font-semibold">Fotos</h2>
      <p>As fotos são reduzidas e têm todos os metadados removidos, inclusive a localização GPS, antes de serem guardadas. Só a equipe vê as fotos.</p>
      <h2 className="text-xl font-semibold">Quem vê</h2>
      <p>
        A página pública de acompanhamento mostra só o status, as datas e as mensagens públicas da equipe. Nome e contato de quem avisou nunca aparecem para
        outras pessoas.
      </p>
      <h2 className="text-xl font-semibold">Seus direitos</h2>
      <p>Para pedir acesso, correção ou exclusão dos seus dados, procure a Gerência de Administração do câmpus informando o número do protocolo.</p>
    </article>
  );
}
