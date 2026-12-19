"use client";

import { Bell, BellOff } from "lucide-react";
import { useEffect, useState } from "react";
import { Botao } from "@/ui/components/botao";

function chave(base64: string) {
  const p = "=".repeat((4 - (base64.length % 4)) % 4);
  const b = atob((base64 + p).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

/** Liga/desliga as notificações do navegador neste aparelho. */
export function AtivarPush({ chavePublica }: { chavePublica: string | null }) {
  const [estado, setEstado] = useState<"carregando" | "indisponivel" | "ativo" | "inativo" | "bloqueado">("carregando");

  useEffect(() => {
    if (!chavePublica || !("serviceWorker" in navigator) || !("PushManager" in window)) return setEstado("indisponivel");
    if (Notification.permission === "denied") return setEstado("bloqueado");
    navigator.serviceWorker.getRegistration().then(async (r) => setEstado((await r?.pushManager.getSubscription()) ? "ativo" : "inativo"));
  }, [chavePublica]);

  async function ativar() {
    const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));
    await navigator.serviceWorker.ready;
    const perm = await Notification.requestPermission();
    if (perm !== "granted") return setEstado("bloqueado");
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave(chavePublica!) });
    await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub) });
    setEstado("ativo");
  }

  async function desativar() {
    const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
    if (sub) {
      await fetch("/api/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
      await sub.unsubscribe();
    }
    setEstado("inativo");
  }

  if (estado === "carregando") return null;
  if (estado === "indisponivel") return <p className="text-sm text-texto-suave">Notificações do navegador não estão disponíveis neste aparelho ou servidor.</p>;
  if (estado === "bloqueado")
    return <p className="text-sm text-texto-suave">As notificações estão bloqueadas neste navegador. Libere nas configurações do site para receber avisos.</p>;
  return estado === "ativo" ? (
    <Botao variante="secundario" onClick={desativar}>
      <BellOff aria-hidden className="size-5" /> Desligar notificações neste aparelho
    </Botao>
  ) : (
    <Botao onClick={ativar}>
      <Bell aria-hidden className="size-5" /> Receber notificações neste aparelho
    </Botao>
  );
}
