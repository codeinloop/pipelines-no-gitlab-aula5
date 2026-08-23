/**
 * Localização (pt/en) das mensagens de validação e dos warnings de lookup —
 * borda de UI, no padrão de `public-tool-content.ts`. O domínio e a API
 * continuam emitindo inglês canônico (contrato do desenvolvedor); aqui a UI
 * traduz por `code`, com fallback para a mensagem inglesa quando o código é
 * desconhecido (vocabulário de warnings é aberto).
 */

import type { Locale } from "@/shared/types/locale";

import {
  DOMAIN_VALIDATION_REASONS,
  type DomainValidationCode,
} from "../domain/domain-name";
import type { DomainIssue } from "../domain/lookup-types";

// ---------------------------------------------------------------------------
// Validação de domínio (validateDomain) — código → mensagem localizada.
// ---------------------------------------------------------------------------

export const VALIDATION_MESSAGES: Record<Locale, Record<DomainValidationCode, string>> = {
  // en = as razões canônicas do domínio, verbatim — zero drift por construção.
  en: { ...DOMAIN_VALIDATION_REASONS },
  pt: {
    required: "Informe um domínio",
    too_long: "O domínio é longo demais",
    url_or_email: "Informe só o nome do domínio, sem URL nem email",
    non_ascii: "Só domínios ASCII ou punycode são suportados",
    ip_address: "Endereços IP não são suportados",
    missing_tld: "O domínio precisa incluir um TLD",
    invalid_label: "O domínio contém um trecho inválido",
    reserved_tld: "TLDs reservados ou privados não são suportados",
    unsupported_tld: "O TLD do domínio não é suportado",
    ip_not_applicable: "Esta consulta não se aplica a endereços IP",
  },
};

export function localizeValidationReason(code: DomainValidationCode, locale: Locale): string {
  return VALIDATION_MESSAGES[locale][code] ?? DOMAIN_VALIDATION_REASONS[code];
}

/** Razão inglesa canônica → código (para localizar mensagens que chegam já em inglês, ex.: warning invalid_domain). */
const CODE_BY_REASON = new Map<string, DomainValidationCode>(
  (Object.entries(DOMAIN_VALIDATION_REASONS) as Array<[DomainValidationCode, string]>).map(
    ([code, reason]) => [reason, code]
  )
);

/**
 * Localiza uma mensagem de validação recebida em inglês (ex.: `message` do
 * warning `invalid_domain`, corpo de erro de API legada). Fallback: a própria
 * mensagem, quando não corresponde a nenhuma razão conhecida.
 */
export function localizeValidationMessage(message: string, locale: Locale): string {
  const code = CODE_BY_REASON.get(message);
  return code ? localizeValidationReason(code, locale) : message;
}

// ---------------------------------------------------------------------------
// Warnings de lookup (DomainIssue) — localizados por code no render.
// Algumas mensagens inglesas interpolam dados (domínio, tipo de registro,
// status HTTP); os localizers extraem esses dados da própria mensagem — que é
// nossa, gerada pelos adapters — e caem no template genérico se o formato mudar.
// ---------------------------------------------------------------------------

type WarningLocalizer = (message: string) => string;

const MISSING_DATA_LABELS_PT: Record<string, string> = {
  registrar: "registrar",
  "expiration date": "data de expiração",
};

function localizeDnsQueryFailed(message: string): string {
  // Formato do adapter: "MX lookup failed (SERVFAIL)." / "A lookup failed."
  const match = /^(\S+) lookup failed( \([^)]+\))?\.$/u.exec(message);
  if (!match) return message;
  return `A consulta ${match[1]} falhou${match[2] ?? ""}.`;
}

const WARNING_MESSAGES_PT: Record<string, WarningLocalizer> = {
  invalid_domain: (message) => localizeValidationMessage(message, "pt"),
  subdomain_reduced: (message) => {
    const match = /ran against (\S+) instead of (\S+)\.$/u.exec(message);
    return match
      ? `Dados de registro só existem para o domínio registrável, então a consulta rodou contra ${match[1]} em vez de ${match[2]}.`
      : "Dados de registro só existem para o domínio registrável, então a consulta rodou contra ele.";
  },
  missing_data: (message) => {
    const match = /^The (.+) was not available/u.exec(message);
    const label = match ? MISSING_DATA_LABELS_PT[match[1]] ?? match[1] : "dado";
    return `O campo ${label} não estava disponível na resposta normalizada da consulta.`;
  },
  rdap_fallback: () => "O RDAP estava indisponível ou sem suporte, então o fallback WHOIS foi usado.",
  rdap_unsupported_tld: () => "Nenhum servidor RDAP foi encontrado para este TLD.",
  rdap_not_found: () => "O servidor RDAP não encontrou este domínio.",
  rdap_rate_limited: () => "O servidor RDAP limitou a requisição.",
  rdap_http_error: (message) => {
    const match = /HTTP (\d+)/u.exec(message);
    return match ? `O servidor RDAP retornou HTTP ${match[1]}.` : "O servidor RDAP retornou um erro HTTP.";
  },
  rdap_invalid_response: () => "O servidor RDAP retornou uma resposta em formato não suportado.",
  rdap_timeout: () => "A requisição RDAP excedeu o tempo limite.",
  rdap_unavailable: () => "A consulta RDAP falhou.",
  whois_unsupported_tld: () => "Nenhum servidor WHOIS foi encontrado para este TLD.",
  whois_not_found: () => "O servidor WHOIS não encontrou este domínio.",
  whois_timeout: () => "A requisição WHOIS excedeu o tempo limite.",
  whois_unavailable: () => "A consulta WHOIS falhou.",
  dns_timeout: localizeDnsQueryFailed,
  dns_query_failed: localizeDnsQueryFailed,
};

/** Códigos de warning com tradução — guard de completude nos testes. */
export const LOCALIZED_WARNING_CODES: ReadonlyArray<string> = Object.keys(WARNING_MESSAGES_PT);

/**
 * Mensagem localizada de um warning de lookup. Em inglês a mensagem original
 * é canônica; em português traduz por code, com fallback para a mensagem
 * inglesa quando o código não é conhecido.
 */
export function localizeDomainWarning(
  warning: Pick<DomainIssue, "code" | "message">,
  locale: Locale
): string {
  if (locale === "en") return warning.message;
  const localize = WARNING_MESSAGES_PT[warning.code];
  return localize ? localize(warning.message) : warning.message;
}
