"use client";

import { useEffect, useState } from "react";

/** Site irmão de "qual é o meu IP" — destino do clique no rodapé. */
const MY_IP_SITE_URL = "https://myip.codetools.dev/";

/** Evita reconsumir o rate limit anônimo a cada full page load na mesma aba. */
const SESSION_STORAGE_KEY = "codetools.client-ip";

/**
 * "Seu IP: 1.2.3.4" no rodapé, linkando para o site myip. O IP é buscado SÓ
 * no cliente (via /api/v1/ip): renderizar no servidor mostraria o IP errado
 * (proxy) e quebraria a hidratação. Antes da resposta — ou se ela falhar — o
 * link fica só com o rótulo, então o clique funciona sempre.
 */
export function FooterIp({ label }: { label: string }) {
  const [ip, setIp] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    resolveClientIp(controller.signal)
      .then((value) => {
        if (value) setIp(value);
      })
      .catch(() => {
        // Sem IP não é erro de página — o link segue funcionando só com o rótulo.
      });

    return () => controller.abort();
  }, []);

  return (
    <a href={MY_IP_SITE_URL} className="rounded-sm transition-colors hover:text-foreground">
      {label}
      {ip ? (
        <>
          : <span className="font-mono text-foreground">{ip}</span>
        </>
      ) : null}
    </a>
  );
}

async function resolveClientIp(signal: AbortSignal): Promise<string | null> {
  const cached = readCachedIp();
  if (cached) return cached;

  const res = await fetch("/api/v1/ip", { headers: { accept: "application/json" }, signal });
  if (!res.ok) return null;

  const data: { ip?: unknown } = await res.json();
  if (typeof data.ip !== "string" || data.ip === "unknown") return null;

  writeCachedIp(data.ip);
  return data.ip;
}

// sessionStorage pode lançar (modo privado/iframes com storage bloqueado).
function readCachedIp(): string | null {
  try {
    return sessionStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeCachedIp(ip: string): void {
  try {
    sessionStorage.setItem(SESSION_STORAGE_KEY, ip);
  } catch {
    // Cache é otimização — sem storage, cada page load busca de novo.
  }
}
