import { defineConfig, devices } from "@playwright/test";

/**
 * Testes de ponta a ponta. Precisam do banco com o seed (npm run db:seed).
 * Rodar: npm run test:e2e   (sobe o servidor de desenvolvimento se ele não estiver no ar)
 * Em ambientes com o Chromium em outro caminho, defina PW_CHROMIUM=/caminho/do/chromium.
 */
const executablePath = process.env.PW_CHROMIUM || undefined;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_URL ?? "http://localhost:3000",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "off",
    launchOptions: { executablePath },
  },
  projects: [
    { name: "celular", use: { ...devices["Pixel 7"], launchOptions: { executablePath } }, testMatch: /publico\.spec/ },
    { name: "computador", use: { viewport: { width: 1280, height: 900 } }, testIgnore: /publico\.spec/ },
  ],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    // Caixa de correio e SUAP falsos, que os próprios testes abrem (senha.spec.ts e suap.spec.ts)
    env: {
      SMTP_HOST: "127.0.0.1",
      SMTP_PORT: "2525",
      SMTP_USUARIO: "gead@teste.local",
      SMTP_SENHA: "teste",
      SUAP_URL: "http://127.0.0.1:2526",
      SUAP_USUARIO: "servico",
      SUAP_SENHA: "teste",
    },
    timeout: 120_000,
  },
});
