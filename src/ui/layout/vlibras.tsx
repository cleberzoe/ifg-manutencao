"use client";

import Script from "next/script";
import { createElement } from "react";

declare global {
  interface Window {
    VLibras?: { Widget: new (url: string) => unknown };
  }
}

/** Widget oficial VLibras (tradução para Libras). */
export function VLibras() {
  // Atributos "vw" exigidos pelo widget oficial.
  return (
    <>
      {createElement(
        "div",
        { vw: "", className: "enabled" },
        createElement("div", { "vw-access-button": "", className: "active" }),
        createElement("div", { "vw-plugin-wrapper": "" }, createElement("div", { className: "vw-plugin-top-wrapper" })),
      )}
      <Script
        src="https://vlibras.gov.br/app/vlibras-plugin.js"
        strategy="lazyOnload"
        onLoad={() => {
          if (window.VLibras) new window.VLibras.Widget("https://vlibras.gov.br/app");
        }}
      />
    </>
  );
}
