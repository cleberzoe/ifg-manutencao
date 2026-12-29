import "dotenv/config";
import { createServer, type Server } from "node:net";
import { Client } from "pg";
import { expect, test, type Page } from "@playwright/test";
import { entrar, semViolacoes, SENHA } from "./apoio";

/**
 * Precisa que o servidor envie e-mails para 127.0.0.1:2525 (o playwright.config.ts já configura
 * isso quando sobe o servidor; se ele já estiver no ar, defina as mesmas variáveis SMTP_*).
 */
const mensagens: string[] = [];
let correio: Server;

test.beforeAll(async () => {
  // Zera o limite de pedidos por hora da conta de demonstração, para o teste poder ser repetido
  const banco = new Client({ connectionString: process.env.DATABASE_URL });
  await banco.connect();
  await banco.query(`DELETE FROM core_redefinicao_senha WHERE "usuarioId" IN (SELECT id FROM core_usuario WHERE email = 'servidor@ifg.edu.br')`);
  await banco.end();

  correio = createServer((s) => {
    let dados: string | null = null;
    let resto = "";
    s.on("error", () => {});
    s.write("220 teste\r\n");
    s.on("data", (b) => {
      const linhas = (resto + b.toString("utf8")).split("\r\n");
      resto = linhas.pop()!;
      for (const l of linhas) {
        if (dados !== null) {
          if (l === ".") {
            mensagens.push(dados);
            dados = null;
            s.write("250 ok\r\n");
          } else dados += `${l}\n`;
        } else if (/^EHLO/i.test(l)) s.write("250-teste\r\n250 AUTH PLAIN\r\n");
        else if (/^AUTH/i.test(l)) s.write("235 ok\r\n");
        else if (/^DATA/i.test(l)) {
          dados = "";
          s.write("354 ok\r\n");
        } else if (/^QUIT/i.test(l)) s.end("221 ok\r\n");
        else s.write("250 ok\r\n");
      }
    });
  });
  await new Promise<void>((ok, erro) => correio.once("error", erro).listen(2525, "127.0.0.1", ok));
});
test.afterAll(() => void correio.close());

async function pedirLink(page: Page, email: string) {
  await page.goto("/entrar");
  await page.getByRole("link", { name: "Esqueci minha senha" }).click();
  await page.waitForURL("**/esqueci-senha");
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("button", { name: "Enviar link" }).click();
  await expect(page.getByText("Confira o seu e-mail")).toBeVisible();
}

async function linkRecebido(posicao: number) {
  await expect.poll(() => mensagens.length).toBeGreaterThan(posicao);
  const texto = mensagens[posicao]!.replace(/=\n/g, "").replace(/=3D/gi, "=");
  const codigo = texto.match(/redefinir-senha\?codigo=([\w-]{43})/)![1]!;
  return `/redefinir-senha?codigo=${codigo}`;
}

test("o olho mostra e esconde a senha no login", async ({ page }) => {
  await page.goto("/entrar");
  const senha = page.getByLabel("Senha");
  await senha.fill("segredo123");
  await expect(senha).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Mostrar senha" }).click();
  await expect(senha).toHaveAttribute("type", "text");
  await expect(senha).toHaveValue("segredo123");
  await semViolacoes(page);
  await page.getByRole("button", { name: "Ocultar senha" }).click();
  await expect(senha).toHaveAttribute("type", "password");
});

test("redefine a senha pelo link do e-mail e encerra o login antigo", async ({ page, browser }) => {
  const antigo = await (await browser.newContext()).newPage();
  await entrar(antigo, "servidor@ifg.edu.br");

  await pedirLink(page, "servidor@ifg.edu.br");
  await semViolacoes(page);
  const link = await linkRecebido(0);

  await page.goto(link);
  await semViolacoes(page);
  const nova = page.getByLabel("Nova senha", { exact: true });
  const repita = page.getByLabel("Repita a nova senha");
  const salvar = page.getByRole("button", { name: "Salvar nova senha" });
  await nova.fill("curta1");
  await repita.fill("curta1");
  await salvar.click();
  await expect(page.getByText("A senha precisa ter pelo menos 10 caracteres.")).toBeVisible();
  // Volta à senha de demonstração, usada pelos outros testes
  await nova.fill(SENHA);
  await repita.fill("outra-senha-1");
  await salvar.click();
  await expect(page.getByText("As duas senhas não são iguais.")).toBeVisible();
  await repita.fill(SENHA);
  await salvar.click();
  await page.waitForURL("**/entrar?redefinida=1");
  await expect(page.getByText("Senha alterada. Entre com a nova senha.")).toBeVisible();

  await antigo.goto("/painel/conta");
  await expect(antigo).toHaveURL(/\/entrar/);
  await entrar(page, "servidor@ifg.edu.br");

  // O link não serve duas vezes
  await antigo.goto(link);
  await expect(antigo.getByText("Este link não vale mais.")).toBeVisible();
});

test("e-mail sem conta recebe a mesma resposta e nada é enviado", async ({ page }) => {
  const antes = mensagens.length;
  await pedirLink(page, "ninguem@ifg.edu.br");
  await page.waitForTimeout(2_000);
  expect(mensagens.length).toBe(antes);
});
