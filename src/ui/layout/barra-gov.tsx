import Script from "next/script";

/** Barra de identidade do Governo Federal (obrigatória nos sites do governo). */
export function BarraGov() {
  return (
    <>
      <div id="barra-brasil" className="min-h-8 bg-[#f1f1f1] dark:bg-cinza-900">
        <ul id="menu-barra-temp" className="m-0 list-none px-4 py-1 text-xs">
          <li>
            <a href="https://www.gov.br/" lang="pt-br" className="text-cinza-700 dark:text-cinza-200">
              gov.br – Governo Federal
            </a>
          </li>
        </ul>
      </div>
      <Script src="https://barra.sistema.gov.br/v1/barra.js" strategy="lazyOnload" />
    </>
  );
}
