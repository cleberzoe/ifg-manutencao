import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Gerência de Administração – IFG Senador Canedo",
    short_name: "GEAD IFG",
    description: "Avise problemas nos espaços do câmpus e acompanhe o atendimento.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#2F9E41",
    lang: "pt-BR",
    icons: [
      { src: "/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icone-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Avisar um problema", url: "/avisar" },
      { name: "Acompanhar um aviso", url: "/acompanhar" },
    ],
  };
}
