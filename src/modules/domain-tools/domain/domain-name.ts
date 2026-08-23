import { getDomain } from "tldts";

/** Código estável de falha de validação — a UI traduz por código; a API usa `reason` (inglês) verbatim. */
export type DomainValidationCode =
  | "required"
  | "too_long"
  | "url_or_email"
  | "non_ascii"
  | "ip_address"
  | "missing_tld"
  | "invalid_label"
  | "reserved_tld"
  | "unsupported_tld"
  | "ip_not_applicable";

/**
 * Razão canônica em inglês por código. Contrato público: a API v1 emite essas
 * strings verbatim no `detail` dos problem+json — NÃO reescrever. Localização
 * acontece na borda de UI (ui/lookup-messages.ts), nunca aqui.
 */
export const DOMAIN_VALIDATION_REASONS: Record<DomainValidationCode, string> = {
  required: "Domain is required",
  too_long: "Domain is too long",
  url_or_email: "Enter only a domain name, not a URL or email address",
  non_ascii: "Only ASCII and punycode domains are supported",
  ip_address: "IP addresses are not supported",
  missing_tld: "Domain must include a TLD",
  invalid_label: "Domain contains an invalid label",
  reserved_tld: "Reserved or private TLDs are not supported",
  unsupported_tld: "Domain TLD is not supported",
  // Emitido pelos serviços registrar/expiração (não por validateDomain): o alvo
  // é um IP válido, mas registrar/expiração só existem para domínios.
  ip_not_applicable: "This lookup does not apply to IP addresses",
};

export type DomainValidationFailure = { ok: false; code: DomainValidationCode; reason: string };

export type DomainValidationResult =
  | { ok: true; domain: string; labels: string[] }
  | DomainValidationFailure;

function invalid(code: DomainValidationCode): DomainValidationFailure {
  return { ok: false, code, reason: DOMAIN_VALIDATION_REASONS[code] };
}

const MAX_DOMAIN_LENGTH = 253;
const LABEL_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u;
const ASCII_DOMAIN_PATTERN = /^[a-z0-9.-]+$/u;
const PUNYCODE_TLD_PATTERN = /^xn--[a-z0-9-]{2,59}$/u;
const ASCII_TLD_PATTERN = /^[a-z]{2,63}$/u;
const RESERVED_OR_PRIVATE_TLDS = new Set([
  "corp",
  "example",
  "home",
  "internal",
  "invalid",
  "lan",
  "local",
  "localhost",
  "test",
]);

export function validateDomain(input: string): DomainValidationResult {
  const domain = input.trim().toLowerCase().replace(/\.$/u, "");

  if (domain.length === 0) {
    return invalid("required");
  }

  if (domain.length > MAX_DOMAIN_LENGTH) {
    return invalid("too_long");
  }

  if (domain.includes("://") || /[\s/@:]/u.test(domain)) {
    return invalid("url_or_email");
  }

  if (!ASCII_DOMAIN_PATTERN.test(domain)) {
    return invalid("non_ascii");
  }

  if (/^\d{1,3}(?:\.\d{1,3}){3}$/u.test(domain)) {
    return invalid("ip_address");
  }

  const labels = domain.split(".");
  if (labels.length < 2) {
    return invalid("missing_tld");
  }

  for (const label of labels) {
    if (!LABEL_PATTERN.test(label)) {
      return invalid("invalid_label");
    }
  }

  const tld = labels[labels.length - 1];
  if (RESERVED_OR_PRIVATE_TLDS.has(tld)) {
    return invalid("reserved_tld");
  }

  if (!ASCII_TLD_PATTERN.test(tld) && !PUNYCODE_TLD_PATTERN.test(tld)) {
    return invalid("unsupported_tld");
  }

  return { ok: true, domain, labels };
}

/**
 * Reduz um hostname ao domínio REGISTRÁVEL segundo a Public Suffix List
 * (admin.google.com → google.com; www.site.com.br → site.com.br).
 *
 * WHOIS/RDAP, registrar, expiração e monitoramento só fazem sentido no nível
 * do registro — subdomínios não têm entrada própria no registry. DNS lookup é
 * a exceção e continua aceitando subdomínios.
 *
 * Retorna null quando não há domínio registrável (TLD puro, sufixo público,
 * hostname inválido).
 */
export function toRegistrableDomain(input: string): string | null {
  const domain = input.trim().toLowerCase().replace(/\.$/u, "");
  if (domain.length === 0) return null;
  return getDomain(domain);
}

export function getDomainTld(domain: string): string {
  const parts = domain.toLowerCase().replace(/\.$/u, "").split(".");
  return parts[parts.length - 1] ?? "";
}
