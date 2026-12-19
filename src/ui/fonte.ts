import localFont from "next/font/local";

/** Open Sans servida localmente (sem depender do Google Fonts em produção). */
export const openSans = localFont({
  variable: "--font-open-sans",
  display: "swap",
  src: [
    { path: "./fonts/open-sans-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/open-sans-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/open-sans-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "./fonts/open-sans-latin-ext-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/open-sans-latin-ext-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/open-sans-latin-ext-700-normal.woff2", weight: "700", style: "normal" },
  ],
});
