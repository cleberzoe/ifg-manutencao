import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker usa a saída "standalone"; na Vercel a plataforma empacota sozinha
  output: process.env.VERCEL ? undefined : "standalone",
  // Fontes e marca lidas do disco pelos PDFs (placas e relatórios)
  outputFileTracingIncludes: {
    "/api/manutencao/placas": ["./src/ui/fonts/ttf/**", "./public/marca/**"],
    "/api/manutencao/relatorios/relatorio.pdf": ["./src/ui/fonts/ttf/**", "./public/marca/**"],
  },
  poweredByHeader: false,
  serverExternalPackages: ["pg", "sharp", "web-push", "pdf-lib", "@pdf-lib/fontkit"],
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
    authInterrupts: true,
    // Voltar a uma tela vista há menos de 30 s é imediato. Salvar algo (server action) e os avisos
    // de tempo real descartam essa cópia; 30 s é também o teto da busca antecipada do menu.
    staleTimes: { dynamic: 30, static: 30 },
  },
};

export default nextConfig;
