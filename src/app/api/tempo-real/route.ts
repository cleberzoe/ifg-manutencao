import { usuarioAtual } from "@/core/auth/sessao";
import { escuta } from "@/core/tempo-real-servidor";

export const dynamic = "force-dynamic";

/** Server-Sent Events: a equipe recebe as mudanças em tempo real. */
export async function GET(req: Request) {
  const u = await usuarioAtual();
  if (!u) return new Response("Faça login", { status: 401 });
  const modulos = new Set(u.modulosAtivos);
  const enc = new TextEncoder();
  let cancelar: (() => void) | undefined;
  let pulso: ReturnType<typeof setInterval> | undefined;

  const stream = new ReadableStream({
    async start(ctrl) {
      const enviar = (texto: string) => {
        try {
          ctrl.enqueue(enc.encode(texto));
        } catch {}
      };
      enviar("retry: 3000\n\n");
      cancelar = await escuta.assinar((e) => {
        if (modulos.has(e.modulo)) enviar(`event: mudanca\ndata: ${JSON.stringify(e)}\n\n`);
      });
      pulso = setInterval(() => enviar(": pulso\n\n"), 25_000);
      req.signal.addEventListener("abort", () => {
        cancelar?.();
        clearInterval(pulso);
        try {
          ctrl.close();
        } catch {}
      });
    },
    cancel() {
      cancelar?.();
      clearInterval(pulso);
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" },
  });
}
