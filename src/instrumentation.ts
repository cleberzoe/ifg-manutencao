/** Roda uma vez quando o servidor Node inicia: sincroniza papéis dos manifestos. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { sincronizarPapeis } = await import("@/core/modules/registro");
    await sincronizarPapeis();
  } catch (e) {
    console.error("[inicio] Falha ao sincronizar papéis dos módulos:", e);
  }
}
