import { Client } from "pg";
import { CANAL_PG, type EventoTempoReal } from "./tempo-real";

type Ouvinte = (e: EventoTempoReal) => void;

/**
 * Uma conexão LISTEN por processo, compartilhada por todas as conexões SSE.
 * Reconecta sozinha se o banco cair.
 */
class Escuta {
  private ouvintes = new Set<Ouvinte>();
  private cliente: Client | null = null;
  private conectando: Promise<void> | null = null;

  private async conectar() {
    const c = new Client({ connectionString: process.env.DATABASE_URL });
    c.on("notification", (msg) => {
      if (msg.channel !== CANAL_PG || !msg.payload) return;
      try {
        const e = JSON.parse(msg.payload) as EventoTempoReal;
        for (const o of this.ouvintes) o(e);
      } catch {}
    });
    c.on("error", () => this.reiniciar());
    c.on("end", () => this.reiniciar());
    await c.connect();
    await c.query(`LISTEN ${CANAL_PG}`);
    this.cliente = c;
  }

  private reiniciar() {
    this.cliente = null;
    this.conectando = null;
    if (this.ouvintes.size) setTimeout(() => this.garantir().catch(() => this.reiniciar()), 2000);
  }

  private garantir() {
    if (this.cliente) return Promise.resolve();
    this.conectando ??= this.conectar();
    return this.conectando;
  }

  async assinar(o: Ouvinte): Promise<() => void> {
    this.ouvintes.add(o);
    await this.garantir();
    return () => {
      this.ouvintes.delete(o);
    };
  }
}

const g = globalThis as unknown as { escutaTempoReal?: Escuta };
export const escuta = (g.escutaTempoReal ??= new Escuta());
