import localFont from "next/font/local";

/**
 * Figtree, servida pelo próprio site (pacote "@fontsource-variable/figtree", licença OFL).
 * Geométrica e enxuta, com algarismos tabulares para as tabelas. Um único arquivo variável de
 * 20 KB (subconjunto latino, cobre todo o português) atende todos os pesos usados.
 * Define a variável CSS --font-figtree, usada em --font-sans (tokens.css).
 */
export const fonte = localFont({
  src: "../../node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2",
  weight: "300 900",
  style: "normal",
  display: "swap",
  variable: "--font-figtree",
});
