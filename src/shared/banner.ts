/**
 * Banner ASCII exibido no startup do servidor (dev e prod).
 * Chamado pelo `src/instrumentation.ts` na phase de Node runtime.
 *
 * Estilo: fonte ANSI Shadow + duas cores (cyan + magenta) num gradiente
 * vertical. Funciona em qualquer terminal com suporte ANSI 16-color
 * (nativo no Windows Terminal, iTerm, Alacritty, GitLab CI runner, etc).
 *
 * NEXT_TELEMETRY_DISABLED=1 já está no Dockerfile, evitando o banner
 * default do Next sobreposto ao nosso.
 */

import { name as PKG_NAME, version as PKG_VERSION } from "../../package.json";
import { version as NEXT_VERSION } from "next/package.json";

const C_RESET = "\x1b[0m";
const C_BOLD = "\x1b[1m";
const C_DIM = "\x1b[2m";
const C_CYAN = "\x1b[36m";
const C_BRIGHT_CYAN = "\x1b[96m";
const C_MAGENTA = "\x1b[35m";
const C_BRIGHT_MAGENTA = "\x1b[95m";
const C_GREY = "\x1b[90m";

const ART_LINES = [
  "  ██████╗ ██████╗ ██████╗ ███████╗████████╗ ██████╗  ██████╗ ██╗     ███████╗",
  " ██╔════╝██╔═══██╗██╔══██╗██╔════╝╚══██╔══╝██╔═══██╗██╔═══██╗██║     ██╔════╝",
  " ██║     ██║   ██║██║  ██║█████╗     ██║   ██║   ██║██║   ██║██║     ███████╗",
  " ██║     ██║   ██║██║  ██║██╔══╝     ██║   ██║   ██║██║   ██║██║     ╚════██║",
  " ╚██████╗╚██████╔╝██████╔╝███████╗   ██║   ╚██████╔╝╚██████╔╝███████╗███████║",
  "  ╚═════╝ ╚═════╝ ╚═════╝ ╚══════╝   ╚═╝    ╚═════╝  ╚═════╝ ╚══════╝╚══════╝",
];

// Gradiente vertical: começa em cyan vívido, termina em magenta vívido.
const GRADIENT = [C_BRIGHT_CYAN, C_CYAN, C_CYAN, C_MAGENTA, C_MAGENTA, C_BRIGHT_MAGENTA];

const FOOTER_LABELS = ["app", "next", "react", "node"];

function detectVersions() {
  return {
    app: PKG_VERSION,
    next: NEXT_VERSION,
    // React não expõe a versão como ESM-friendly; lemos via process.env do bun
    // ou fallback para o range conhecido.
    react: process.env.npm_package_dependencies_react ?? "19.x",
    node: process.versions.node,
  };
}

function pad(label: string, value: string) {
  return `${C_GREY}${label}${C_RESET}${C_DIM}=${C_RESET}${C_BOLD}${value}${C_RESET}`;
}

let printed = false;

export function printBanner(): void {
  // Idempotente — o instrumentation.register pode ser chamado em múltiplos
  // workers/forks; preferimos um banner por processo.
  if (printed) return;
  printed = true;

  const versions = detectVersions();

  const lines: string[] = [""];
  for (let i = 0; i < ART_LINES.length; i++) {
    lines.push(`${C_BOLD}${GRADIENT[i] ?? C_CYAN}${ART_LINES[i]}${C_RESET}`);
  }

  const footer = [
    pad(FOOTER_LABELS[0], `v${versions.app}`),
    pad(FOOTER_LABELS[1], versions.next),
    pad(FOOTER_LABELS[2], versions.react),
    pad(FOOTER_LABELS[3], versions.node),
  ].join(`  ${C_DIM}·${C_RESET}  `);

  lines.push("");
  lines.push(`  ${footer}`);
  lines.push(`  ${C_DIM}${PKG_NAME}${C_RESET}  ${C_DIM}·${C_RESET}  ${C_GREY}Feito sob o sol escaldante de Brasília${C_RESET}`);
  lines.push("");

  // process.stdout direto evita prefixos de logger e mantém o banner íntegro.
  process.stdout.write(lines.join("\n") + "\n");
}
