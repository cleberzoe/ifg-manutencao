/** Roda uma vez quando o servidor Node inicia. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { sincronizarPapeis } = await import("@/core/modules/registro");
    await sincronizarPapeis();
  } catch (e) {
    console.error("[inicio] Falha ao sincronizar papéis dos módulos:", e);
  }
  // Gera as ordens de serviço preventivas agora e a cada 6 horas
  const { gerarOrdens } = await import("@/modules/manutencao/servicos/agenda");
  const rodar = () => gerarOrdens().catch((e) => console.error("[agenda] Falha ao gerar ordens:", e));
  setTimeout(rodar, 5_000);
  setInterval(rodar, 6 * 3_600_000).unref();
}
