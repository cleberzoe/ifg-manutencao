/** Roda uma vez quando o servidor Node inicia. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { sincronizarPapeis } = await import("@/core/modules/registro");
    await sincronizarPapeis();
  } catch (e) {
    console.error("[inicio] Falha ao sincronizar papéis dos módulos:", e);
  }
  // Na Vercel não há servidor contínuo: a tarefa diária fica em /api/cron/diario (vercel.json)
  if (process.env.VERCEL) return;
  // Gera as ordens de serviço preventivas agora e a cada 6 horas; limpa eventos antigos
  const { gerarOrdens } = await import("@/modules/manutencao/servicos/agenda");
  const { limparEventosAntigos } = await import("@/core/tempo-real");
  const rodar = () => {
    gerarOrdens().catch((e) => console.error("[agenda] Falha ao gerar ordens:", e));
    limparEventosAntigos().catch(() => {});
  };
  setTimeout(rodar, 5_000);
  setInterval(rodar, 6 * 3_600_000).unref();
}
