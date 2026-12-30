import "dotenv/config";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "pg";
import { chromium, expect, test, type BrowserContext } from "@playwright/test";
import { entrar } from "./apoio";

/** Carrega a extensão de verdade, apontada para um SUAP falso com o mesmo HTML da tela de servidores. */
const SUAP = "http://127.0.0.1:2527";
const PORTAL = process.env.E2E_URL ?? "http://localhost:3000";
let suap: Server;
let contexto: BrowserContext;
let pasta: string;
let id: string;
let modo: "normal" | "sem-login" | "incompleta" | "robo" = "normal";
const pedidos: string[] = [];

const linha = (n: number, sigla: string, situacao = "ATIVO PERMANENTE - 01") => `<tr><th></th><td class="field-get_foto"></td>
<td class="field-get_info_principal"><dl><dt class="hidden">Nome:</dt><dd>Pessoa Fictícia ${String.fromCharCode(64 + n)} (99100${String(n).padStart(2, "0")})</dd><dt class="hidden">E-mail:</dt><dd><a href="#">pessoa${n}@suap.teste</a></dd><dt>Telefones institucionais:</dt><dd>(62) 0000-0000</dd></dl></td>
<td class="field-get_info_cargo"><dl><dt>Cargo:</dt><dd>ASSISTENTE EM ADMINISTRACAO</dd><dt>FG1 - SEN-X:</dt><dd>COORDENADOR(A)</dd><dt>Situação:</dt><dd>${situacao}</dd></dl></td>
<td class="field-get_info_funcional"><dl><dt>SIAPE Lotação:</dt><dd>CP-X</dd><dt>SIAPE Exercício:</dt><dd>X</dd><dt>SUAP:</dt><dd>${sigla}-GA</dd></dl></td></tr>`;

function pagina(url: URL) {
  if (modo === "sem-login") return `<form><input type="password"></form>`;
  const senador = url.searchParams.get("setor__uo") === "12";
  const [sigla, nome] = senador ? ["SEN", "CÂMPUS SENADOR CANEDO"] : ["REI", "REITORIA"];
  const todas = senador
    ? [linha(1, sigla), linha(2, sigla), linha(3, sigla), linha(4, sigla, "APOSENTADO - 02")]
    : [linha(5, sigla), linha(6, sigla), linha(7, sigla)];
  const p = Number(url.searchParams.get("p") ?? 1);
  const tudo = url.searchParams.has("all");
  const vistas = tudo ? todas.slice(0, modo === "incompleta" ? 3 : undefined) : todas.slice((p - 1) * 2, p * 2);
  return `<select name="setor__uo__djt_filter_ac"><option value="x" selected>${nome}</option></select>
    <div class="pagination"><ul><li>Mostrando ${todas.length} Servidores</li></ul>${senador && !tudo ? '<a href="#">Mostrar tudo</a>' : ""}</div>
    <table id="result_list"><tbody>${vistas.join("")}</tbody></table>`;
}

async function limpar() {
  const banco = new Client({ connectionString: process.env.DATABASE_URL });
  await banco.connect();
  await banco.query("DELETE FROM core_servidor_suap");
  await banco.query("DELETE FROM core_unidade_suap");
  await banco.end();
}

test.beforeAll(async () => {
  await limpar();
  suap = createServer((req, res) => {
    const url = new URL(req.url!, SUAP);
    if (url.pathname.startsWith("/admin/rh/servidor/")) {
      pedidos.push(url.search);
      if (modo === "robo") return res.writeHead(302, { location: "http://verificacao.invalid/" }).end();
    }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(`<!doctype html><title>SUAP</title>${pagina(url)}`);
  });
  await new Promise<void>((ok, erro) => suap.once("error", erro).listen(2527, "127.0.0.1", ok));

  pasta = mkdtempSync(join(tmpdir(), "extensao-"));
  cpSync("extensao", pasta, { recursive: true });
  for (const arquivo of ["config.js", "manifest.json"]) {
    const c = join(pasta, arquivo);
    writeFileSync(c, readFileSync(c, "utf8").replaceAll("https://suap.ifg.edu.br", SUAP).replaceAll("https://ifg-manutencao-kq29.vercel.app", PORTAL));
  }
  contexto = await chromium.launchPersistentContext("", {
    channel: process.env.PW_CHROMIUM ? undefined : "chromium",
    executablePath: process.env.PW_CHROMIUM || undefined,
    headless: true,
    locale: "pt-BR",
    args: [`--disable-extensions-except=${pasta}`, `--load-extension=${pasta}`],
  });
  const servico = contexto.serviceWorkers()[0] ?? (await contexto.waitForEvent("serviceworker"));
  id = new URL(servico.url()).host;
});
test.afterAll(async () => {
  await contexto?.close();
  suap?.close();
  if (pasta) rmSync(pasta, { recursive: true });
  await limpar();
});

test("leva a lista do SUAP aberto para o cadastro de pessoas", async () => {
  const abaSuap = await contexto.newPage();
  await abaSuap.goto(`${SUAP}/`);
  const janela = await contexto.newPage();
  const abrirJanela = () => janela.goto(`chrome-extension://${id}/janela.html`);
  const senador = janela.getByRole("button", { name: "Trazer Câmpus Senador Canedo" });
  const filtrado = janela.getByRole("button", { name: "Trazer o câmpus filtrado no SUAP" });
  await abrirJanela();

  // Sem login no portal: não chega a ler o SUAP
  await expect(filtrado).toBeDisabled();
  await senador.click();
  await expect(janela.getByText("Entre no portal, na aba que abri")).toBeVisible({ timeout: 30_000 });
  expect(pedidos).toEqual([]);

  const abaPortal = await contexto.newPage();
  await entrar(abaPortal, "admin@ifg.edu.br");

  for (const [m, texto] of [
    ["sem-login", "Entre no SUAP nesta aba"],
    ["robo", "pediu uma verificação"],
    ["incompleta", "Nada foi enviado"],
  ] as const) {
    modo = m;
    await senador.click();
    await expect(janela.getByText(texto)).toBeVisible({ timeout: 30_000 });
  }

  modo = "normal";
  let nova = contexto.waitForEvent("page");
  await senador.click();
  let cadastro = await nova;
  await cadastro.waitForURL("**/novo?campus=SEN", { timeout: 30_000 });
  const lista = cadastro.getByRole("list", { name: "Servidores encontrados" });
  await expect(lista.getByRole("listitem")).toHaveCount(3); // sem o aposentado
  await cadastro.getByRole("button", { name: "Usar Pessoa Fictícia A" }).click();
  await expect(cadastro.getByLabel("E-mail institucional")).toHaveValue("pessoa1@suap.teste");
  await expect(cadastro.locator("select[name=setorId] option:checked")).toHaveText(/^GEAD/);

  // Outro câmpus: o que estiver filtrado na tela do SUAP, página por página
  await abaSuap.goto(`${SUAP}/admin/rh/servidor/?setor__uo=1&excluido__exact=0`);
  await abrirJanela();
  nova = contexto.waitForEvent("page");
  await filtrado.click();
  cadastro = await nova;
  await cadastro.waitForURL("**/novo?campus=REI", { timeout: 30_000 });
  await expect(cadastro.getByRole("list", { name: "Servidores encontrados" }).getByRole("listitem")).toHaveCount(3);
});

test("só administrador envia a lista", async ({ page }) => {
  const enviar = () => page.evaluate(() => fetch("/api/admin/suap", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).then((r) => r.status));
  await page.goto("/entrar");
  expect(await enviar()).toBe(401);
  await entrar(page, "servidor@ifg.edu.br");
  expect(await enviar()).toBe(403);
});
