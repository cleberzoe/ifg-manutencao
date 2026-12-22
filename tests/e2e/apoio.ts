import { expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

export const SENHA = "ifg-demo-2027";

export async function entrar(page: Page, email: string) {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(SENHA);
  await page.locator("main button[type=submit]").click();
  await page.waitForURL(/\/painel/);
}

/** Verifica WCAG 2.2 A/AA com o axe. Ignora os widgets externos (barra gov.br e VLibras). */
export async function semViolacoes(page: Page) {
  // Espera a entrada da tela terminar: no meio do esmaecer o contraste medido não é o final.
  // As animações sem fim (cores do fundo) ficam de fora.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || !(a.timeline instanceof DocumentTimeline) || a.effect?.getComputedTiming().iterations === Infinity));
  const r = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .exclude("#barra-brasil")
    .exclude("[vw]")
    .exclude("nextjs-portal")
    .analyze();
  const resumo = r.violations.map((v) => `${v.id} (${v.impact}): ${v.help} → ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`);
  expect(resumo, `Violações em ${page.url()}`).toEqual([]);
}

/** IP inventado para os testes não esbarrarem no limite de envios por hora. */
export const ipAleatorio = () => `10.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`;
