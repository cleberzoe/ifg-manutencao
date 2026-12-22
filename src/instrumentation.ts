/** Roda uma vez quando o servidor Node inicia. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // Na Vercel não há servidor contínuo: a tarefa diária fica em /api/cron/diario (vercel.json) e os
  // papéis são sincronizados na publicação. Repetir aqui atrasaria a primeira tela após uma pausa.
  if (process.env.VERCEL) return;
  try {
    const { sincronizarPapeis } = await import("@/core/modules/registro");
    await sincronizarPapeis();
  } catch (e) {
    console.error("[inicio] Falha ao sincronizar papéis dos módulos:", e);
  }
  // Gera as ordens preventivas e avisa prazos de contratos agora e a cada 6 horas; limpa eventos antigos
  const { gerarOrdens } = await import("@/modules/manutencao/servicos/agenda");
  const { limparEventosAntigos } = await import("@/core/tempo-real");
  const { avisarPrazosContratos } = await import("@/modules/contratos/servicos/alertas");
  const { modulosAtivos } = await import("@/core/modules/registro");
  const rodar = () => {
    gerarOrdens().catch((e) => console.error("[agenda] Falha ao gerar ordens:", e));
    modulosAtivos()
      .then((a) => (a.includes("contratos") ? avisarPrazosContratos() : 0))
      .catch((e) => console.error("[contratos] Falha ao avisar prazos:", e));
    limparEventosAntigos().catch(() => {});
  };
  setTimeout(rodar, 5_000);
  setInterval(rodar, 6 * 3_600_000).unref();
}
