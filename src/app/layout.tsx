import type { Metadata, Viewport } from "next";
import { openSans } from "@/ui/fonte";
import { scriptTema } from "@/ui/layout/preferencias";
import { RegistrarServiceWorker } from "@/ui/layout/registrar-sw";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Gerência de Administração – IFG Senador Canedo", template: "%s – GEAD IFG Senador Canedo" },
  description: "Avise problemas nos espaços do câmpus e acompanhe o atendimento da Gerência de Administração.",
  applicationName: "GEAD IFG Senador Canedo",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icone-192.png", apple: "/icone-192.png" },
};

export const viewport: Viewport = {
  themeColor: "#2F9E41",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={openSans.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: scriptTema }} />
      </head>
      <body className="min-h-dvh antialiased">
        <a href="#conteudo" className="pular-conteudo">
          Ir para o conteúdo
        </a>
        {children}
        <RegistrarServiceWorker />
      </body>
    </html>
  );
}
