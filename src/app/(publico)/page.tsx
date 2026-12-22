import { Camera, Search } from "lucide-react";
import { BotaoLink } from "@/ui/components/botao";
import { Mosaico } from "@/ui/components/mosaico";

export default function Inicio() {
  return (
    <div className="flex flex-col gap-10">
      <section className="destaque cartao flex flex-col gap-5 px-5 py-9 sm:px-10 sm:py-12">
        <Mosaico />
        <h1 className="max-w-[11em] text-[2.375rem] leading-[1.05] font-semibold tracking-[-0.03em] text-balance sm:text-[3.25rem]">
          Viu algum problema no câmpus? Avise a gente.
        </h1>
        <p className="max-w-[34rem] text-lg text-texto-suave">
          Lâmpada queimada, vazamento, ar-condicionado parado, carteira quebrada. Conte o que viu e a equipe da Gerência de
          Administração cuida do resto. Não precisa fazer login.
        </p>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <BotaoLink href="/avisar" tamanho="lg">
            <Camera aria-hidden className="size-6" />
            Avisar um problema
          </BotaoLink>
          <BotaoLink href="/acompanhar" tamanho="lg" variante="secundario">
            <Search aria-hidden className="size-6" />
            Acompanhar meu aviso
          </BotaoLink>
        </div>
      </section>

      <section aria-labelledby="como-funciona">
        <h2 id="como-funciona" className="text-xl font-semibold">
          Como funciona
        </h2>
        <ol className="mt-4 grid gap-6 sm:grid-cols-3">
          {[
            ["Aponte a câmera", "Leia o QR code da placa no local. O formulário já abre com o lugar certo."],
            ["Conte o que viu", "Escolha o tipo do problema e, se quiser, tire uma foto."],
            ["Acompanhe", "Você recebe um número de protocolo para ver o andamento quando quiser."],
          ].map(([titulo, texto], i) => (
            <li key={titulo} className="flex gap-3">
              <span
                aria-hidden
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primaria-sutil font-semibold text-primaria"
              >
                {i + 1}
              </span>
              <div>
                <p className="font-semibold">{titulo}</p>
                <p className="text-texto-suave">{texto}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
