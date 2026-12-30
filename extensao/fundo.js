import { coletar } from "./coletor.js";
import { PORTAL } from "./config.js";

const CADASTRO = `${PORTAL}/painel/admin/pessoas/novo`;
let ocupado = false;

const situacao = (tipo, texto) => chrome.storage.session.set({ situacao: { tipo, texto } });

async function executar(tabId, func, args) {
  const [r] = await chrome.scripting.executeScript({ target: { tabId }, func, args });
  if (!r?.result) throw new Error("A página não respondeu. Recarregue a aba e tente de novo.");
  return r.result;
}

async function abaPronta(tabId) {
  for (let i = 0; i < 120; i++) {
    if ((await chrome.tabs.get(tabId)).status === "complete") return;
    await new Promise((ok) => setTimeout(ok, 250));
  }
  throw new Error("O portal demorou para abrir. Tente de novo.");
}

/** Roda na aba do portal, com o login do portal. Sem lista, só confere o acesso. */
async function enviar(lista) {
  try {
    const r = await fetch("/api/admin/suap", lista ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(lista) } : undefined);
    return { status: r.status, ...(await r.json().catch(() => ({}))) };
  } catch {
    return { status: 0 };
  }
}

function conferir(r) {
  if (r.status === 401) throw new Error("Entre no portal, na aba que abri, e clique de novo na extensão.");
  if (r.status === 403) throw new Error("A sua conta do portal não pode cadastrar pessoas. Entre como administrador.");
  if (r.status !== 200) throw new Error(r.erro ?? "O portal não aceitou a lista. Tente de novo.");
  return r;
}

async function trazer(suapTabId, uo) {
  let portal;
  let mostrarPortal = false;
  try {
    await situacao("andamento", "Conferindo o seu acesso ao portal…");
    // Sempre uma aba nova: a pessoa pode estar com um formulário aberto em outra
    portal = await chrome.tabs.create({ url: CADASTRO, active: false });
    await abaPronta(portal.id);
    mostrarPortal = true;
    conferir(await executar(portal.id, enviar, [null]));
    mostrarPortal = false;

    await situacao("andamento", "Lendo a lista no SUAP… Não feche a aba dele.");
    const lista = await executar(suapTabId, coletar, [uo]);
    if (lista.erro) throw new Error(lista.erro);

    await situacao("andamento", `Enviando ${lista.pessoas.length} servidores para o portal…`);
    const r = conferir(await executar(portal.id, enviar, [lista]));
    await situacao("ok", `${r.total} servidores de ${r.unidade} estão no portal.`);
    await chrome.tabs.update(portal.id, { url: `${CADASTRO}?campus=${encodeURIComponent(r.sigla)}`, active: true });
  } catch (e) {
    await situacao("erro", e instanceof Error ? e.message : String(e));
    if (portal) await (mostrarPortal ? chrome.tabs.update(portal.id, { active: true }) : chrome.tabs.remove(portal.id)).catch(() => {});
  }
}

chrome.runtime.onMessage.addListener((m, remetente, responder) => {
  if (remetente.id !== chrome.runtime.id || m?.acao !== "trazer" || !/^\d+$/.test(m.uo)) return;
  if (ocupado) return void responder(false);
  ocupado = true;
  // O Chrome encerra o serviço da extensão após 30 s sem atividade; uma lista longa leva mais que isso
  const acordado = setInterval(chrome.runtime.getPlatformInfo, 20_000);
  trazer(m.aba, m.uo).finally(() => {
    clearInterval(acordado);
    ocupado = false;
    responder(true);
  });
  return true;
});
