import type { Locale } from "@/shared/types/locale";
import type { DomainToolSlug } from "../domain/tool-routes";

export type PublicDomainToolKind = "dns" | "whois" | "registrar" | "expiration";

export interface PublicDomainToolContent {
  readonly slug: DomainToolSlug;
  readonly kind: PublicDomainToolKind;
  readonly apiPath: string;
  readonly title: string;
  /** Rótulo curto pra navegação (tabs, sidebar compacto). */
  readonly navLabel: string;
  /** CTA específico da ferramenta nos cards de landing/home. */
  readonly cta: string;
  readonly description: string;
  readonly inputLabel: string;
  readonly inputPlaceholder: string;
  readonly submitLabel: string;
  readonly emptyTitle: string;
  readonly emptyDescription: string;
  readonly explanationTitle: string;
  readonly explanation: string;
  readonly copyLabel: string;
  readonly copiedLabel: string;
}

/** Strings compartilhadas do painel de resultado — iguais pra todas as ferramentas públicas. */
export interface DomainToolResultsContent {
  readonly resultsFor: string;
  readonly checkedAtLabel: string;
  readonly loading: string;
  readonly noRecords: string;
  readonly notesTitle: string;
  readonly unavailable: string;
  readonly invalidTitle: string;
  readonly invalidDescription: string;
  readonly table: {
    readonly type: string;
    readonly value: string;
    readonly priority: string;
  };
  readonly fields: {
    readonly source: string;
    readonly registrar: string;
    readonly registrant: string;
    readonly created: string;
    readonly updated: string;
    readonly expires: string;
    readonly checked: string;
    readonly daysLeft: string;
    readonly statuses: string;
    readonly nameservers: string;
  };
  /** Rótulos do painel de alocação de IP (WHOIS de um endereço IP). */
  readonly ipNetwork: {
    readonly title: string;
    readonly name: string;
    readonly organization: string;
    readonly cidr: string;
    readonly range: string;
    readonly country: string;
    readonly rir: string;
    readonly handle: string;
  };
  readonly status: {
    readonly ok: string;
    readonly invalid: string;
    readonly not_found: string;
    readonly unsupported: string;
    readonly timeout: string;
    readonly rate_limited: string;
    readonly unavailable: string;
  };
  readonly statusLabel: string;
}

const RESULTS_CONTENT: Record<Locale, DomainToolResultsContent> = {
  en: {
    resultsFor: "Results for",
    checkedAtLabel: "Checked",
    loading: "Running lookup...",
    noRecords: "No DNS records were returned for the queried record types.",
    notesTitle: "Notes",
    unavailable: "Unavailable",
    invalidTitle: "That doesn't look like a valid domain",
    invalidDescription: "Check the spelling and try again — for example, example.com.",
    table: { type: "Type", value: "Value", priority: "Priority" },
    fields: {
      source: "Source",
      registrar: "Registrar",
      registrant: "Registrant",
      created: "Created",
      updated: "Updated",
      expires: "Expires",
      checked: "Checked",
      daysLeft: "Days left",
      statuses: "Domain statuses",
      nameservers: "Nameservers",
    },
    ipNetwork: {
      title: "IP network",
      name: "Network name",
      organization: "Organization",
      cidr: "CIDR",
      range: "Range",
      country: "Country",
      rir: "RIR",
      handle: "Handle",
    },
    status: {
      ok: "OK",
      invalid: "Invalid",
      not_found: "Not found",
      unsupported: "Unsupported",
      timeout: "Timed out",
      rate_limited: "Rate limited",
      unavailable: "Unavailable",
    },
    statusLabel: "Lookup status",
  },
  pt: {
    resultsFor: "Resultados de",
    checkedAtLabel: "Consultado",
    loading: "Consultando...",
    noRecords: "Nenhum registro DNS foi retornado para os tipos consultados.",
    notesTitle: "Observações",
    unavailable: "Indisponível",
    invalidTitle: "Isso não parece um domínio válido",
    invalidDescription: "Confira a grafia e tente de novo — por exemplo, exemplo.com.",
    table: { type: "Tipo", value: "Valor", priority: "Prioridade" },
    fields: {
      source: "Fonte",
      registrar: "Registrar",
      registrant: "Titular",
      created: "Criado",
      updated: "Atualizado",
      expires: "Expira",
      checked: "Consultado",
      daysLeft: "Dias restantes",
      statuses: "Status do domínio",
      nameservers: "Nameservers",
    },
    ipNetwork: {
      title: "Rede do IP",
      name: "Nome da rede",
      organization: "Organização",
      cidr: "CIDR",
      range: "Faixa",
      country: "País",
      rir: "RIR",
      handle: "Handle",
    },
    status: {
      ok: "OK",
      invalid: "Inválido",
      not_found: "Não encontrado",
      unsupported: "Não suportado",
      timeout: "Tempo esgotado",
      rate_limited: "Limite de requisições",
      unavailable: "Indisponível",
    },
    statusLabel: "Status da consulta",
  },
};

export function getDomainToolResultsContent(locale: Locale): DomainToolResultsContent {
  return RESULTS_CONTENT[locale];
}

const CONTENT: Record<Locale, Record<DomainToolSlug, PublicDomainToolContent>> = {
  en: {
    "dns-lookup": {
      slug: "dns-lookup",
      kind: "dns",
      apiPath: "/api/domain-tools/dns",
      title: "DNS lookup",
      navLabel: "DNS",
      cta: "Look up DNS",
      description: "Inspect the public DNS records that control how a domain resolves and receives email.",
      inputLabel: "Domain",
      inputPlaceholder: "example.com",
      submitLabel: "Lookup DNS",
      emptyTitle: "Run a DNS lookup",
      emptyDescription: "Enter a domain to query A, AAAA, MX, NS, TXT, CNAME, and SOA records.",
      explanationTitle: "How to read this",
      explanation: "A and AAAA records point traffic to IP addresses. MX records route email. TXT records often hold verification, SPF, DKIM, or DMARC data. NS and SOA records identify the authoritative DNS setup.",
      copyLabel: "Copy JSON",
      copiedLabel: "Copied",
    },
    whois: {
      slug: "whois",
      kind: "whois",
      apiPath: "/api/domain-tools/whois",
      title: "WHOIS lookup",
      navLabel: "WHOIS",
      cta: "Look up WHOIS",
      description: "Get normalized registration data from RDAP first, with WHOIS fallback when needed.",
      inputLabel: "Domain",
      inputPlaceholder: "example.com",
      submitLabel: "Lookup WHOIS",
      emptyTitle: "Run a WHOIS lookup",
      emptyDescription: "Enter a domain to inspect registrar, lifecycle dates, statuses, and nameservers.",
      explanationTitle: "Data source note",
      explanation: "RDAP is preferred because it is structured and standardized. Some registries still omit fields or rate limit requests, so missing data does not always mean the domain is invalid.",
      copyLabel: "Copy JSON",
      copiedLabel: "Copied",
    },
    registrar: {
      slug: "registrar",
      kind: "registrar",
      apiPath: "/api/domain-tools/registrar",
      title: "Registrar checker",
      navLabel: "Registrar",
      cta: "Check registrar",
      description: "Identify the registrar currently responsible for a domain when registry data exposes it.",
      inputLabel: "Domain",
      inputPlaceholder: "example.com",
      submitLabel: "Check registrar",
      emptyTitle: "Check a registrar",
      emptyDescription: "Enter a domain to find the registrar from normalized RDAP/WHOIS data.",
      explanationTitle: "Why registrar data may be missing",
      explanation: "Some TLDs redact registrar information, expose it under different fields, or temporarily block automated lookups. The result is normalized so your workflow does not depend on registry-specific formats.",
      copyLabel: "Copy JSON",
      copiedLabel: "Copied",
    },
    "domain-expiration": {
      slug: "domain-expiration",
      kind: "expiration",
      apiPath: "/api/domain-tools/expiration",
      title: "Domain expiration checker",
      navLabel: "Expiration",
      cta: "Check expiration",
      description: "Check when a domain expires and how much renewal time is left.",
      inputLabel: "Domain",
      inputPlaceholder: "example.com",
      submitLabel: "Check expiration",
      emptyTitle: "Check expiration",
      emptyDescription: "Enter a domain to retrieve the expiration date and days until expiration.",
      explanationTitle: "Renewal safety",
      explanation: "Expiration dates come from RDAP/WHOIS data and may lag behind registrar control panels. Use this as an independent signal, not as the only renewal source of truth.",
      copyLabel: "Copy JSON",
      copiedLabel: "Copied",
    },
  },
  pt: {
    "dns-lookup": {
      slug: "dns-lookup",
      kind: "dns",
      apiPath: "/api/domain-tools/dns",
      title: "Consulta DNS",
      navLabel: "DNS",
      cta: "Consultar DNS",
      description: "Inspecione os registros DNS públicos que controlam resolução e email de um domínio.",
      inputLabel: "Domínio",
      inputPlaceholder: "exemplo.com",
      submitLabel: "Consultar DNS",
      emptyTitle: "Faça uma consulta DNS",
      emptyDescription: "Informe um domínio para consultar registros A, AAAA, MX, NS, TXT, CNAME e SOA.",
      explanationTitle: "Como interpretar",
      explanation: "Registros A e AAAA apontam tráfego para IPs. MX roteia email. TXT costuma guardar verificações, SPF, DKIM ou DMARC. NS e SOA mostram a configuração DNS autoritativa.",
      copyLabel: "Copiar JSON",
      copiedLabel: "Copiado",
    },
    whois: {
      slug: "whois",
      kind: "whois",
      apiPath: "/api/domain-tools/whois",
      title: "Consulta WHOIS",
      navLabel: "WHOIS",
      cta: "Consultar WHOIS",
      description: "Obtenha dados normalizados de registro usando RDAP primeiro e WHOIS como fallback.",
      inputLabel: "Domínio",
      inputPlaceholder: "exemplo.com",
      submitLabel: "Consultar WHOIS",
      emptyTitle: "Faça uma consulta WHOIS",
      emptyDescription: "Informe um domínio para ver registrar, datas, status e nameservers.",
      explanationTitle: "Nota sobre a fonte dos dados",
      explanation: "RDAP é preferido por ser estruturado e padronizado. Alguns registries ainda omitem campos ou limitam requisições, então dados ausentes nem sempre significam domínio inválido.",
      copyLabel: "Copiar JSON",
      copiedLabel: "Copiado",
    },
    registrar: {
      slug: "registrar",
      kind: "registrar",
      apiPath: "/api/domain-tools/registrar",
      title: "Verificador de registrar",
      navLabel: "Registrar",
      cta: "Verificar registrar",
      description: "Identifique o registrar responsável por um domínio quando o registry disponibiliza essa informação.",
      inputLabel: "Domínio",
      inputPlaceholder: "exemplo.com",
      submitLabel: "Verificar registrar",
      emptyTitle: "Verifique um registrar",
      emptyDescription: "Informe um domínio para encontrar o registrar em dados RDAP/WHOIS normalizados.",
      explanationTitle: "Por que o registrar pode não aparecer",
      explanation: "Alguns TLDs redigem informações, expõem campos diferentes ou bloqueiam consultas automatizadas temporariamente. O resultado é normalizado para não depender de formatos específicos.",
      copyLabel: "Copiar JSON",
      copiedLabel: "Copiado",
    },
    "domain-expiration": {
      slug: "domain-expiration",
      kind: "expiration",
      apiPath: "/api/domain-tools/expiration",
      title: "Expiração de domínio",
      navLabel: "Expiração",
      cta: "Verificar expiração",
      description: "Confira quando um domínio expira e quanto tempo resta para renovar.",
      inputLabel: "Domínio",
      inputPlaceholder: "exemplo.com",
      submitLabel: "Verificar expiração",
      emptyTitle: "Verifique a expiração",
      emptyDescription: "Informe um domínio para buscar a data de expiração e os dias restantes.",
      explanationTitle: "Segurança na renovação",
      explanation: "Datas de expiração vêm de RDAP/WHOIS e podem ficar atrasadas em relação ao painel do registrar. Use como sinal independente, não como única fonte de verdade.",
      copyLabel: "Copiar JSON",
      copiedLabel: "Copiado",
    },
  },
};

export function getPublicDomainToolContent(slug: DomainToolSlug, locale: Locale): PublicDomainToolContent {
  return CONTENT[locale][slug];
}

export function listPublicDomainToolContent(locale: Locale): PublicDomainToolContent[] {
  return (["dns-lookup", "whois", "registrar", "domain-expiration"] as const).map((slug) => CONTENT[locale][slug]);
}
