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
  },
};

export default nextConfig;
