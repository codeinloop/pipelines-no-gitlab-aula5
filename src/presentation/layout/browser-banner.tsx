"use client";

import { useEffect } from "react";

/**
 * Banner ASCII no DevTools console do navegador.
 * Renderizado uma vez por mount (component fica no layout root, então uma
 * vez por sessão). Sobrevive a SPA navigation porque o layout não remonta.
 *
 * Usa `%c` + CSS pra colorir; ASCII art preserva tipografia em monospace.
 */

const ART = `
  ██████╗ ██████╗ ██████╗ ███████╗████████╗ ██████╗  ██████╗ ██╗     ███████╗
 ██╔════╝██╔═══██╗██╔══██╗██╔════╝╚══██╔══╝██╔═══██╗██╔═══██╗██║     ██╔════╝
 ██║     ██║   ██║██║  ██║█████╗     ██║   ██║   ██║██║   ██║██║     ███████╗
 ██║     ██║   ██║██║  ██║██╔══╝     ██║   ██║   ██║██║   ██║██║     ╚════██║
 ╚██████╗╚██████╔╝██████╔╝███████╗   ██║   ╚██████╔╝╚██████╔╝███████╗███████║
  ╚═════╝ ╚═════╝ ╚═════╝ ╚══════╝   ╚═╝    ╚═════╝  ╚═════╝ ╚══════╝╚══════╝
`;

const ART_STYLE = [
  "color: #22d3ee", // cyan-400
  "font-family: ui-monospace, SFMono-Regular, Menlo, monospace",
  "font-weight: 700",
  "line-height: 1",
  "text-shadow: 0 0 18px rgba(34,211,238,0.35), 0 0 4px rgba(217,70,239,0.4)",
].join(";");

const TITLE_STYLE = [
  "background: linear-gradient(90deg,#22d3ee 0%,#a855f7 60%,#ec4899 100%)",
  "color: #fff",
  "font: 600 13px/1.6 ui-sans-serif, system-ui",
  "padding: 4px 10px",
  "border-radius: 6px",
].join(";");

const SUBTLE_STYLE = "color: #94a3b8; font: 12px/1.6 ui-sans-serif, system-ui";

export function BrowserBanner() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as typeof window & { __codetoolsBannerPrinted?: boolean };
    if (w.__codetoolsBannerPrinted) return;
    w.__codetoolsBannerPrinted = true;

    console.log(`%c${ART}`, ART_STYLE);
    console.log(
      "%cCodeTools%c  Feito de dev para dev.",
      TITLE_STYLE,
      `  ${SUBTLE_STYLE}`
    );
    console.log(
      "%cOrgulhosamente feito sob o sol escaldante de Brasília ☀️",
      SUBTLE_STYLE
    );
  }, []);

  return null;
}
