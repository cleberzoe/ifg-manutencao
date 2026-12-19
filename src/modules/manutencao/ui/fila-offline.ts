/**
 * Fila offline do formulário público: se a rede do câmpus cair, o aviso é
 * guardado no IndexedDB e enviado quando a conexão voltar.
 */
const BANCO = "gead-fila";
const LOJA = "avisos";

export interface AvisoPendente {
  idEnvio: string;
  campos: Record<string, string>;
  fotos: { nome: string; tipo: string; dados: Blob }[];
  criadoEm: number;
}

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, erro) => {
    const r = indexedDB.open(BANCO, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(LOJA, { keyPath: "idEnvio" });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
}

async function transacao<T>(modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await abrir();
  return new Promise((ok, erro) => {
    const req = fn(db.transaction(LOJA, modo).objectStore(LOJA));
    req.onsuccess = () => ok(req.result);
    req.onerror = () => erro(req.error);
  });
}

export const guardarPendente = (a: AvisoPendente) => transacao("readwrite", (s) => s.put(a));
export const listarPendentes = () => transacao<AvisoPendente[]>("readonly", (s) => s.getAll() as IDBRequest<AvisoPendente[]>);
export const removerPendente = (id: string) => transacao("readwrite", (s) => s.delete(id));

export function montarFormData(a: AvisoPendente): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(a.campos)) f.append(k, v);
  f.set("idEnvio", a.idEnvio);
  for (const foto of a.fotos) f.append("fotos", new File([foto.dados], foto.nome, { type: foto.tipo }));
  return f;
}

export interface ResultadoEnvio {
  protocolo: string;
  chave: string;
}

/** Envia os avisos guardados. Devolve os que foram registrados. */
export async function enviarPendentes(): Promise<ResultadoEnvio[]> {
  if (typeof indexedDB === "undefined" || !navigator.onLine) return [];
  const enviados: ResultadoEnvio[] = [];
  for (const a of await listarPendentes().catch(() => [])) {
    try {
      const r = await fetch("/api/manutencao/avisos", { method: "POST", body: montarFormData(a) });
      if (r.status === 201) {
        enviados.push(await r.json());
        await removerPendente(a.idEnvio);
      } else if (r.status === 422 || r.status === 400) {
        await removerPendente(a.idEnvio); // dado inválido não adianta reenviar
      }
    } catch {
      break; // ainda sem rede
    }
  }
  return enviados;
}

const CHAVE_MEUS = "gead-meus-avisos";
/** Guarda no aparelho os avisos enviados, para acompanhar depois. */
export function lembrarAviso(r: ResultadoEnvio) {
  try {
    const lista: (ResultadoEnvio & { em: number })[] = JSON.parse(localStorage.getItem(CHAVE_MEUS) ?? "[]");
    lista.unshift({ ...r, em: Date.now() });
    localStorage.setItem(CHAVE_MEUS, JSON.stringify(lista.slice(0, 20)));
  } catch {}
}
export function meusAvisosNoAparelho(): (ResultadoEnvio & { em: number })[] {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_MEUS) ?? "[]");
  } catch {
    return [];
  }
}
