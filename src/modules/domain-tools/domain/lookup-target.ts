/**
 * Classifica a entrada de um lookup em domínio vs endereço IP.
 *
 * Substitui `validateDomain` na borda das ferramentas que aceitam IP (DNS →
 * reverso; WHOIS → alocação RDAP). IPs são testados ANTES da validação de
 * domínio — senão um IPv6 (com `:`) cairia no guard `url_or_email`. Quando não
 * é IP, delega para `validateDomain` e reembala o sucesso como `kind: "domain"`,
 * preservando o contrato de falha (mesmos códigos/razões).
 */

import type { DomainValidationFailure } from "./domain-name";
import { validateDomain } from "./domain-name";
import { parseIp } from "./ip-address";

export type LookupTarget =
  | { readonly kind: "domain"; readonly value: string; readonly labels: string[] }
  | { readonly kind: "ipv4"; readonly value: string }
  | { readonly kind: "ipv6"; readonly value: string };

export type LookupTargetResult = { readonly ok: true; readonly target: LookupTarget } | DomainValidationFailure;

export function classifyLookupTarget(input: string): LookupTargetResult {
  const ip = parseIp(input);
  if (ip) {
    return { ok: true, target: { kind: ip.version === 4 ? "ipv4" : "ipv6", value: ip.normalized } };
  }

  const validation = validateDomain(input);
  if (!validation.ok) return validation;

  return { ok: true, target: { kind: "domain", value: validation.domain, labels: validation.labels } };
}

/** True para alvos IP (v4 ou v6) — açúcar de leitura nos serviços. */
export function isIpTarget(target: LookupTarget): target is Extract<LookupTarget, { kind: "ipv4" | "ipv6" }> {
  return target.kind === "ipv4" || target.kind === "ipv6";
}
