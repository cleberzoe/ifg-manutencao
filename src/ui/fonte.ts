import localFont from "next/font/local";

/**
 * Open Sans servida localmente (sem depender do Google Fonts em produção).
 * Só o subconjunto "latin": já cobre todo o português (á, ã, ç, ê…). Menos arquivos = página mais rápida.
 */
export const openSans = localFont({
  variable: "--font-open-sans",
  display: "swap",
  src: [
    { path: "./fonts/open-sans-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/open-sans-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/open-sans-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
});
