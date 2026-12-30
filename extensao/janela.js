import { SENADOR_CANEDO, SUAP } from "./config.js";

const $ = (id) => document.getElementById(id);
const LISTA = `${SUAP}/admin/rh/servidor/`;

const [ativa] = await chrome.tabs.query({ active: true, currentWindow: true });
const abasSuap = await chrome.tabs.query({ url: `${SUAP}/*` });
const suap = abasSuap.find((a) => a.id === ativa?.id) ?? abasSuap[0];
const filtrado = suap?.url?.startsWith(LISTA) ? new URL(suap.url).searchParams.get("setor__uo") : null;

function mostrar(s) {
  $("situacao").className = s?.tipo ?? "";
  $("situacao").textContent = s?.texto ?? "";
}
function liberar(sim) {
  $("senador").disabled = !sim || !suap;
  $("filtrado").disabled = !sim || !/^\d+$/.test(filtrado ?? "");
}

async function trazer(uo) {
  liberar(false);
  const aceito = await chrome.runtime.sendMessage({ acao: "trazer", aba: suap.id, uo });
  if (aceito === false) mostrar({ tipo: "andamento", texto: "Já estou trazendo uma lista. Aguarde." });
  liberar(true);
}

$("senador").addEventListener("click", () => trazer(SENADOR_CANEDO));
$("filtrado").addEventListener("click", () => trazer(filtrado));
$("lista").addEventListener("click", (e) => {
  e.preventDefault();
  chrome.tabs.create({ url: `${LISTA}?excluido__exact=0` });
});
chrome.storage.session.onChanged.addListener((m) => m.situacao && mostrar(m.situacao.newValue));

if (!suap) $("orientacao").textContent = "Abra o SUAP em outra aba, entre com a sua conta e clique aqui de novo.";
liberar(true);
mostrar((await chrome.storage.session.get("situacao")).situacao);
