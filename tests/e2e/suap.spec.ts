import "dotenv/config";
import { createServer, type Server } from "node:http";
import { Client } from "pg";
import { expect, test } from "@playwright/test";
import { entrar, semViolacoes } from "./apoio";

/** SUAP falso em 127.0.0.1:2526 (o playwright.config.ts aponta o sistema para ele). */
let suap: Server;
let modo: "normal" | "robo" | "sem-permissao" = "normal";
const pedidos: string[] = [];

const pessoa = (matricula: string, nome: string, campus: string, setor: string, categoria = "tecnico_administrativo") => ({
  matricula, nome, campus, setor_suap: setor, categoria, cargo: "ASSISTENTE EM ADMINISTRACAO (PCIFE) - 701200",
});
const PESSOAS = [
  pessoa("9900001", "JOÃO TESTE DO SUAP", "SEN", "GEAD/SEN"),
  pessoa("9900002", "MARIA TESTE DO SUAP", "SEN", "GE"),
  pessoa("9900003", "ESTAGIÁRIO TESTE", "SEN", "GE", "estagiario"),
  pessoa("9900004", "CARLA TESTE DA REITORIA", "REI", "PROAD"),
];

async function limpar() {
  const banco = new Client({ connectionString: process.env.DATABASE_URL });
  await banco.connect();
  await banco.query(`DELETE FROM core_usuario WHERE email LIKE '%@suap.teste'`);
  await banco.query(`DELETE FROM core_servidor WHERE siape LIKE '99000%'`);
  await banco.query("DELETE FROM core_servidor_suap");
  await banco.query("DELETE FROM core_unidade_suap");
  await banco.end();
}

test.beforeAll(async () => {
  suap = createServer((req, res) => {
    const url = new URL(req.url!, "http://suap");
    pedidos.push(url.pathname + url.search);
    const json = (status: number, corpo: unknown) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(corpo));
    if (modo === "robo") return res.writeHead(302, { location: "https://validate.perfdrive.com/" }).end();
    if (url.pathname === "/api/v2/autenticacao/token/") return json(200, { access: "a.b.c", refresh: "r" });
    if (req.headers.authorization !== "Bearer a.b.c") return json(401, {});
    if (modo === "sem-permissao") return json(403, {});
    if (url.pathname.includes("unidades")) return json(200, { results: [{ sigla: "REI", nome: "REITORIA" }, { sigla: "SEN", nome: "CÂMPUS SENADOR CANEDO" }], next: null });
    // Uma pessoa por página, para passar pela paginação
    const lista = PESSOAS.filter((p) => !url.searchParams.get("campus") || p.campus === url.searchParams.get("campus"));
    const n = Number(url.searchParams.get("page"));
    json(200, { count: lista.length, results: lista.slice(n - 1, n), next: n < lista.length ? "https://outro-endereco.invalid/" : null });
  });
  await new Promise<void>((ok, erro) => suap.once("error", erro).listen(2526, "127.0.0.1", ok));
});
test.beforeEach(async () => {
  modo = "normal";
  pedidos.length = 0;
  await limpar();
});
test.afterAll(async () => {
  suap.close();
  await limpar();
});

test("busca em Senador Canedo, muda para a Reitoria e cadastra", async ({ page }) => {
  await entrar(page, "admin@ifg.edu.br");
  await page.goto("/painel/admin/pessoas/novo");
  const lista = page.getByRole("list", { name: "Servidores encontrados" });
  const campus = page.getByRole("search").getByLabel("Câmpus ou Reitoria");

  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(lista.getByRole("listitem")).toHaveCount(2); // sem o estagiário e sem a Reitoria
  await expect(campus).toHaveValue("SEN");
  expect(pedidos.filter((p) => p.includes("/servidores/")).every((p) => p.includes("campus=SEN"))).toBe(true);
  await semViolacoes(page);

  // Sem acento e com a cópia guardada: não consulta o SUAP de novo
  const antes = pedidos.length;
  await page.getByLabel("Nome ou matrícula SIAPE").fill("joao suap");
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(lista.getByRole("listitem")).toHaveCount(1);
  expect(pedidos.length).toBe(antes);

  await page.getByRole("button", { name: "Usar João Teste do Suap" }).click();
  await expect(page.getByLabel("Nome completo")).toHaveValue("João Teste do Suap");
  await expect(page.getByLabel("SIAPE (opcional)", { exact: true })).toHaveValue("9900001");
  await expect(page.getByLabel("Setor")).not.toHaveValue(""); // GEAD/SEN vira GEAD

  await page.getByLabel("Nome ou matrícula SIAPE").fill("");
  await campus.selectOption("REI");
  await page.getByRole("button", { name: "Usar Carla Teste da Reitoria" }).click();
  await expect(page.getByLabel("Setor")).toHaveValue("");
  await page.getByLabel("E-mail institucional").fill("carla@suap.teste");
  await page.getByRole("button", { name: "Cadastrar pessoa" }).click();
  await expect(page.getByText("Senha provisória criada")).toBeVisible();

  await campus.selectOption("");
  await expect(lista.getByRole("listitem")).toHaveCount(3);
  await expect(lista.getByRole("link", { name: "Já cadastrado: abrir Carla Teste da Reitoria" })).toBeVisible();
  await page.goto("/painel/admin/pessoas?q=9900004");
  await expect(page.getByText("SIAPE 9900004 · Reitoria")).toBeVisible();
});

test("explica quando o SUAP barra ou nega a consulta", async ({ page }) => {
  await entrar(page, "admin@ifg.edu.br");
  await page.goto("/painel/admin/pessoas/novo");
  modo = "robo";
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(page.getByText("proteção contra robôs do SUAP barrou")).toBeVisible();
  modo = "sem-permissao";
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(page.getByText("não tem permissão no SUAP")).toBeVisible();
  // O cadastro à mão continua disponível
  await expect(page.getByRole("button", { name: "Cadastrar pessoa" })).toBeVisible();
});
