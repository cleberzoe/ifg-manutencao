/* Service worker do Portal GEAD: guarda o formulário de aviso para funcionar sem internet. */
const VERSAO = "gead-v1";
const ESSENCIAIS = ["/avisar", "/acompanhar", "/", "/manifest.webmanifest", "/icone-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ESSENCIAIS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/") || url.pathname.startsWith("/painel")) return;

  // Arquivos estáticos do Next: cache primeiro
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/marca/")) {
    e.respondWith(
      caches.match(req).then(
        (r) => r || fetch(req).then((resp) => { const c = resp.clone(); caches.open(VERSAO).then((cache) => cache.put(req, c)); return resp; }),
      ),
    );
    return;
  }
  // Páginas: rede primeiro, cache se estiver sem internet
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((resp) => {
          if (resp.ok && (url.pathname === "/avisar" || url.pathname === "/")) {
            const c = resp.clone();
            caches.open(VERSAO).then((cache) => cache.put(url.pathname === "/avisar" && url.search ? req : url.pathname, c));
          }
          return resp;
        })
        .catch(async () => (await caches.match(req)) || (await caches.match("/avisar")) || Response.error()),
    );
  }
});

// Notificações push da equipe
self.addEventListener("push", (e) => {
  const d = e.data ? e.data.json() : {};
  e.waitUntil(self.registration.showNotification(d.titulo || "Gerência de Administração", { body: d.corpo || "", icon: "/icone-192.png", data: { link: d.link || "/painel" }, tag: d.tag }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const link = (e.notification.data && e.notification.data.link) || "/painel";
  e.waitUntil(
    self.clients.matchAll({ type: "window" }).then((ws) => {
      for (const w of ws) if ("focus" in w) { w.navigate(link); return w.focus(); }
      return self.clients.openWindow(link);
    }),
  );
});
