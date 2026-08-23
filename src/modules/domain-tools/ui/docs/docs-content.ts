/**
 * Conteúdo localizado (pt/en) da documentação da API — padrão de
 * `public-tool-content.ts`: interfaces tipadas + `Record<Locale, X>` +
 * accessors `getX(locale)`.
 *
 * A documentação vive DENTRO das páginas existentes (sem área /docs):
 * - seção "API" da página de cada ferramenta (ToolApiSection);
 * - seção "API" da landing de categoria /tools/domain-tools
 *   (DomainToolsApiSection), que concentra quickstart, catálogo de erros
 *   (anchors #<code>) e limites de uso (#rate-limits).
 *
 * Duas camadas estritas:
 * 1. Conteúdo técnico locale-stable (métodos, paths, nomes de campo, enums,
 *    snippets, JSON de exemplo) vive SÓ no registry/snippets — nunca aqui.
 * 2. Prosa explicativa localizada vive aqui, inclusive o mapa
 *    `descriptionKey → texto` que traduz cada param/campo/erro do registry.
 *    O teste de completude (docs-content.test.ts) garante que toda
 *    descriptionKey do registry resolve nos DOIS locales — drift quebra CI.
 */

import type { ProblemCode } from "@/shared/api/problem";
import type { Locale } from "@/shared/types/locale";

import type { ApiDocSlug } from "./docs-routes";

export interface DocsTableLabels {
  readonly name: string;
  readonly type: string;
  readonly required: string;
  readonly requiredYes: string;
  readonly requiredNo: string;
  readonly description: string;
  readonly field: string;
  readonly status: string;
  readonly code: string;
  readonly when: string;
  readonly header: string;
  readonly example: string;
}

/** Seção "API" da página de ferramenta (ToolApiSection). */
export interface ToolApiSectionContent {
  readonly heading: string;
  readonly requestTitle: string;
  readonly exampleRequestTitle: string;
  readonly responseTitle: string;
  readonly exampleResponseTitle: string;
  readonly exampleResponseCaption: string;
  readonly errorsTitle: string;
  readonly errorsIntro: string;
  readonly errorsCatalogLink: string;
  readonly rateLimitTitle: string;
  /** Placeholder `{rpm}` é substituído pelo valor de RATE_LIMIT_DOCS na renderização. */
  readonly rateLimitNote: string;
  readonly rateLimitLink: string;
  readonly cacheNote: string;
}

/** Seção "API" da landing /tools/domain-tools (DomainToolsApiSection). */
export interface CategoryApiSectionContent {
  readonly heading: string;
  readonly intro: string;
  readonly quickstartTitle: string;
  readonly quickstartIntro: string;
  readonly quickstartResponseCaption: string;
  readonly endpointsTitle: string;
  readonly endpointsIntro: string;
  readonly errorsTitle: string;
  readonly errorsIntro1: string;
  readonly errorsIntro2: string;
  readonly handlingTitle: string;
  readonly handlingIntro: string;
  readonly rateLimitsTitle: string;
  readonly rateLimitsIntro: string;
  /** Placeholders `{rpm}` e `{window}` substituídos por RATE_LIMIT_DOCS. */
  readonly policyDescription: string;
  readonly wafNote: string;
  readonly headersTitle: string;
  readonly headersIntro: string;
  readonly policyHeaderDescription: string;
  readonly rateLimitHeaderDescription: string;
  readonly retryAfterDescription: string;
  readonly fairUseTitle: string;
  readonly fairUse: string;
  readonly needMoreTitle: string;
  readonly needMore: string;
  readonly needMoreCta: string;
  readonly openapiTitle: string;
  readonly openapiDescription: string;
  readonly openapiCta: string;
}

/** Seção "MCP" da landing /tools/domain-tools (DomainToolsMcpSection, anchor #mcp). */
export interface McpSectionContent {
  readonly heading: string;
  readonly intro: string;
  readonly endpointLabel: string;
  readonly configTitle: string;
  readonly configIntro: string;
  readonly claudeCodeCaption: string;
  readonly jsonConfigCaption: string;
  readonly toolsTitle: string;
  readonly toolsIntro: string;
  readonly protocolNote: string;
  /** Placeholders `{rpm}`/`{window}` substituídos por RATE_LIMIT_DOCS; linka #rate-limits. */
  readonly limitsNote: string;
  readonly limitsLink: string;
}

export interface ApiDocsContent {
  readonly copyLabel: string;
  readonly copiedLabel: string;
  readonly snippetsAriaLabel: string;
  readonly table: DocsTableLabels;
  readonly toolSection: ToolApiSectionContent;
  readonly categorySection: CategoryApiSectionContent;
  readonly mcpSection: McpSectionContent;
}

export interface EndpointDocContent {
  readonly title: string;
  readonly summary: string;
  readonly inputRuleNote: string;
  /** descriptionKey (registry/schema) → prosa localizada. */
  readonly descriptions: Readonly<Record<string, string>>;
}

// ---------------------------------------------------------------------------
// Descrições compartilhadas entre endpoints (warnings, checkedAt).
// ---------------------------------------------------------------------------

const SHARED_FIELDS_EN = {
  checkedAt: "When the lookup actually ran (ISO 8601, UTC). A CDN-cached response can be up to the cache lifetime old — this field is the source of truth.",
  warnings: "Non-fatal issues observed during the lookup. Empty when everything went cleanly.",
  "warnings.code": "Machine-readable warning code. The vocabulary is open (new codes may be added without a version bump) — treat unknown codes as informational.",
  "warnings.message": "Human-readable explanation. The prose may be reworded — never match on it, match on code.",
  "warnings.severity": "How much the warning affects the answer: info, warning or error.",
} as const;

const SHARED_FIELDS_PT = {
  checkedAt: "Quando a consulta realmente rodou (ISO 8601, UTC). Uma resposta cacheada na CDN pode ter até o tempo de vida do cache — este campo é a fonte de verdade.",
  warnings: "Problemas não fatais observados durante a consulta. Vazio quando tudo correu limpo.",
  "warnings.code": "Código de aviso legível por máquina. O vocabulário é aberto (códigos novos podem surgir sem quebrar a versão) — trate códigos desconhecidos como informativos.",
  "warnings.message": "Explicação legível por humanos. O texto pode mudar — nunca faça match nele, use o code.",
  "warnings.severity": "Quanto o aviso afeta a resposta: info, warning ou error.",
} as const;

const REGISTRATION_DOMAIN_EN =
  "The domain the lookup actually ran against (lowercased). Subdomains are reduced to the registrable domain per the public suffix list.";
const REGISTRATION_DOMAIN_PT =
  "O domínio contra o qual a consulta realmente rodou (minúsculas). Subdomínios são reduzidos ao domínio registrável segundo a public suffix list.";

const REGISTRATION_PARAM_EN =
  "Domain to look up — ASCII/punycode only (convert internationalized names to their xn-- form first). Subdomains are reduced to the registrable domain; a subdomain_reduced info warning is added when that happens.";
const REGISTRATION_PARAM_PT =
  "Domínio a consultar — só ASCII/punycode (converta nomes internacionalizados para a forma xn-- antes). Subdomínios são reduzidos ao domínio registrável; um aviso subdomain_reduced (info) é adicionado quando isso acontece.";

const SOURCE_EN =
  "Data source that produced the answer: RDAP is tried first, TCP WHOIS is the fallback; none when no source could answer.";
const SOURCE_PT =
  "Fonte de dados que produziu a resposta: RDAP é tentado primeiro, WHOIS TCP é o fallback; none quando nenhuma fonte respondeu.";

// ---------------------------------------------------------------------------
// Conteúdo por endpoint.
// ---------------------------------------------------------------------------

const ENDPOINT_CONTENT: Record<Locale, Record<ApiDocSlug, EndpointDocContent>> = {
  en: {
    "dns-lookup": {
      title: "DNS Lookup API",
      summary:
        "Resolves the public DNS records (A, AAAA, CNAME, MX, NS, SOA, TXT) of a domain or subdomain using external resolvers, and returns them as normalized JSON.",
      inputRuleNote:
        "DNS lookups query the name as-is: subdomains are accepted and are not reduced, because they have their own records.",
      descriptions: {
        ...SHARED_FIELDS_EN,
        "params.domain":
          "Domain or subdomain to resolve — ASCII/punycode only (convert internationalized names to their xn-- form first). Subdomains are queried as-is.",
        "params.types":
          "Comma-separated, case-insensitive list of record types to query (a, aaaa, cname, mx, ns, soa, txt). Omit for all seven. Duplicates are ignored; an unknown token fails closed with 400 validation_error.",
        domain: "The name that was resolved. DNS lookups keep subdomains as-is — they have their own records.",
        protocol: "Always dns for this endpoint.",
        status:
          "ok when at least one record was found; not_found when the name resolves to no records of the requested types (still HTTP 200 — a successful answer, not an error).",
        records: "The DNS records found, restricted to the requested types when the ?types= filter is present.",
        "records.type": "DNS record type.",
        "records.name": "The name the record answers for.",
        "records.value": "Record data: address, target host, text content, or the rendered SOA/MX payload.",
        "records.priority": "MX preference — present only on MX records; lower is preferred.",
      },
    },
    whois: {
      title: "WHOIS API",
      summary:
        "Returns normalized registration data — registrar, registrant (holder), lifecycle dates, EPP statuses and nameservers — via RDAP with TCP WHOIS fallback, as a single stable JSON shape.",
      inputRuleNote:
        "WHOIS data exists only at the registration level: subdomains are reduced to the registrable domain (a subdomain_reduced info warning is added). An IP address returns its RIR network allocation in the ipNetwork object instead.",
      descriptions: {
        ...SHARED_FIELDS_EN,
        "params.domain": REGISTRATION_PARAM_EN,
        domain: REGISTRATION_DOMAIN_EN,
        protocol:
          "Protocol that produced the answer: RDAP is tried first, TCP WHOIS is the fallback (a rdap_fallback warning is added); none when no source could answer.",
        status:
          "ok when registration data was found; not_found when the domain is not registered (still HTTP 200 — a successful answer).",
        registrar: "Registrar name, or null when the registry redacts or omits it.",
        registrant:
          "Registrant (domain holder) contact. Null when the registry redacts it entirely (common under GDPR); individual fields may also be null or privacy placeholders such as REDACTED FOR PRIVACY.",
        "registrant.name": "Registrant name, or null when redacted.",
        "registrant.organization": "Registrant organization, or null when absent or redacted.",
        "registrant.country":
          "Registrant country — ISO 3166-1 alpha-2 when the registry provides it, or the country name from the contact address.",
        createdAt: "Registration date (ISO 8601), or null when unavailable.",
        updatedAt: "Last update date (ISO 8601), or null when unavailable.",
        expiresAt: "Expiration date (ISO 8601), or null when unavailable.",
        statuses: "EPP/RDAP domain status strings (for example client transfer prohibited).",
        nameservers: "Delegated nameserver hosts, lowercased.",
        ipNetwork:
          "IP allocation data — present only for IP lookups (the domain-registration fields above are then null); null for domains.",
        "ipNetwork.handle": "Registry handle of the network object (for example NET-8-8-8-0-2).",
        "ipNetwork.name": "Network name assigned by the RIR (for example GOGL).",
        "ipNetwork.organization": "Holder organization, from the registrant entity's vCard.",
        "ipNetwork.cidr": "CIDR block covering the allocation (for example 8.8.8.0/24), or null when it cannot be derived.",
        "ipNetwork.startAddress": "First address of the allocation range.",
        "ipNetwork.endAddress": "Last address of the allocation range.",
        "ipNetwork.country": "ISO 3166-1 alpha-2 country code of the allocation, when the RIR provides it.",
        "ipNetwork.rir": "Regional Internet Registry that answered: arin, ripe, apnic, lacnic or afrinic.",
      },
    },
    registrar: {
      title: "Registrar API",
      summary:
        "Returns just the registrar of a domain, derived from registration data (RDAP with WHOIS fallback) — a focused answer for routing, auditing and inventory scripts.",
      inputRuleNote:
        "Registrar data exists only at the registration level: subdomains are reduced to the registrable domain. When the registry redacts the field, the response is still 200 with registrar: null and status \"unavailable\".",
      descriptions: {
        ...SHARED_FIELDS_EN,
        "params.domain": REGISTRATION_PARAM_EN,
        domain: REGISTRATION_DOMAIN_EN,
        source: SOURCE_EN,
        status:
          "ok when the registrar was found; not_found when the domain is not registered; unavailable (with a missing_data warning) when the lookup succeeded but the registry redacted the field — all three are HTTP 200.",
        registrar: "Registrar name, or null when the registry redacts or omits it (see the missing_data warning).",
      },
    },
    "domain-expiration": {
      title: "Domain Expiration API",
      summary:
        "Returns the expiration date of a domain and the number of whole days until it expires, derived from registration data (RDAP with WHOIS fallback).",
      inputRuleNote:
        "Expiration data exists only at the registration level: subdomains are reduced to the registrable domain. When the registry redacts the date, the response is still 200 with expiresAt: null and status \"unavailable\".",
      descriptions: {
        ...SHARED_FIELDS_EN,
        "params.domain": REGISTRATION_PARAM_EN,
        domain: REGISTRATION_DOMAIN_EN,
        source: SOURCE_EN,
        status:
          "ok when the expiration date was found; not_found when the domain is not registered; unavailable (with a missing_data warning) when the lookup succeeded but the registry redacted the date — all three are HTTP 200.",
        expiresAt: "Expiration date (ISO 8601), or null when unavailable.",
        daysUntilExpiration:
          "Whole days until expiration, rounded up, relative to checkedAt. Negative when already expired; null when the expiration date is unavailable.",
      },
    },
  },
  pt: {
    "dns-lookup": {
      title: "API de Consulta DNS",
      summary:
        "Resolve os registros DNS públicos (A, AAAA, CNAME, MX, NS, SOA, TXT) de um domínio ou subdomínio usando resolvers externos e devolve JSON normalizado.",
      inputRuleNote:
        "A consulta DNS usa o nome como veio: subdomínios são aceitos e não são reduzidos, porque têm registros próprios.",
      descriptions: {
        ...SHARED_FIELDS_PT,
        "params.domain":
          "Domínio ou subdomínio a resolver — só ASCII/punycode (converta nomes internacionalizados para a forma xn-- antes). Subdomínios são consultados como vieram.",
        "params.types":
          "Lista separada por vírgula, case-insensitive, dos tipos de registro a consultar (a, aaaa, cname, mx, ns, soa, txt). Omita para os sete. Duplicatas são ignoradas; um token desconhecido falha fechado com 400 validation_error.",
        domain: "O nome que foi resolvido. A consulta DNS mantém subdomínios como vieram — eles têm registros próprios.",
        protocol: "Sempre dns neste endpoint.",
        status:
          "ok quando pelo menos um registro foi encontrado; not_found quando o nome não resolve para registros dos tipos pedidos (ainda é HTTP 200 — resposta bem-sucedida, não erro).",
        records: "Os registros DNS encontrados, restritos aos tipos pedidos quando o filtro ?types= está presente.",
        "records.type": "Tipo do registro DNS.",
        "records.name": "O nome pelo qual o registro responde.",
        "records.value": "Dado do registro: endereço, host de destino, texto ou o payload SOA/MX renderizado.",
        "records.priority": "Preferência MX — presente só em registros MX; menor é preferido.",
      },
    },
    whois: {
      title: "API de WHOIS",
      summary:
        "Retorna dados de registro normalizados — registrar, titular (registrant), datas de ciclo de vida, status EPP e nameservers — via RDAP com fallback para WHOIS TCP, num único formato JSON estável.",
      inputRuleNote:
        "Dados WHOIS só existem no nível do registro: subdomínios são reduzidos ao domínio registrável (um aviso subdomain_reduced, info, é adicionado). Um endereço IP retorna a alocação de rede do RIR no objeto ipNetwork.",
      descriptions: {
        ...SHARED_FIELDS_PT,
        "params.domain": REGISTRATION_PARAM_PT,
        domain: REGISTRATION_DOMAIN_PT,
        protocol:
          "Protocolo que produziu a resposta: RDAP é tentado primeiro, WHOIS TCP é o fallback (um aviso rdap_fallback é adicionado); none quando nenhuma fonte respondeu.",
        status:
          "ok quando dados de registro foram encontrados; not_found quando o domínio não está registrado (ainda é HTTP 200 — resposta bem-sucedida).",
        registrar: "Nome do registrar, ou null quando o registry redige ou omite o campo.",
        registrant:
          "Contato do titular do domínio. Null quando o registry redige tudo (comum pós-GDPR); campos individuais também podem ser null ou placeholders de privacidade como REDACTED FOR PRIVACY.",
        "registrant.name": "Nome do titular, ou null quando redigido.",
        "registrant.organization": "Organização do titular, ou null quando ausente ou redigida.",
        "registrant.country":
          "País do titular — ISO 3166-1 alpha-2 quando o registry fornece, ou o nome do país do endereço de contato.",
        createdAt: "Data de registro (ISO 8601), ou null quando indisponível.",
        updatedAt: "Data da última atualização (ISO 8601), ou null quando indisponível.",
        expiresAt: "Data de expiração (ISO 8601), ou null quando indisponível.",
        statuses: "Strings de status EPP/RDAP do domínio (por exemplo client transfer prohibited).",
        nameservers: "Nameservers delegados, em minúsculas.",
        ipNetwork:
          "Dados de alocação de IP — presentes só em consultas de IP (os campos de registro de domínio acima ficam null); null para domínios.",
        "ipNetwork.handle": "Handle do objeto de rede no registro (por exemplo NET-8-8-8-0-2).",
        "ipNetwork.name": "Nome da rede atribuído pelo RIR (por exemplo GOGL).",
        "ipNetwork.organization": "Organização detentora, do vCard da entidade registrante.",
        "ipNetwork.cidr": "Bloco CIDR que cobre a alocação (por exemplo 8.8.8.0/24), ou null quando não pode ser derivado.",
        "ipNetwork.startAddress": "Primeiro endereço da faixa da alocação.",
        "ipNetwork.endAddress": "Último endereço da faixa da alocação.",
        "ipNetwork.country": "Código de país ISO 3166-1 alpha-2 da alocação, quando o RIR fornece.",
        "ipNetwork.rir": "Registro Regional de Internet que respondeu: arin, ripe, apnic, lacnic ou afrinic.",
      },
    },
    registrar: {
      title: "API de Registrar",
      summary:
        "Retorna só o registrar de um domínio, derivado dos dados de registro (RDAP com fallback WHOIS) — resposta focada para scripts de roteamento, auditoria e inventário.",
      inputRuleNote:
        "Dados de registrar só existem no nível do registro: subdomínios são reduzidos ao domínio registrável. Quando o registry redige o campo, a resposta ainda é 200 com registrar: null e status \"unavailable\".",
      descriptions: {
        ...SHARED_FIELDS_PT,
        "params.domain": REGISTRATION_PARAM_PT,
        domain: REGISTRATION_DOMAIN_PT,
        source: SOURCE_PT,
        status:
          "ok quando o registrar foi encontrado; not_found quando o domínio não está registrado; unavailable (com aviso missing_data) quando a consulta funcionou mas o registry redigiu o campo — os três são HTTP 200.",
        registrar: "Nome do registrar, ou null quando o registry redige ou omite o campo (veja o aviso missing_data).",
      },
    },
    "domain-expiration": {
      title: "API de Expiração de Domínio",
      summary:
        "Retorna a data de expiração de um domínio e o número de dias inteiros até expirar, derivados dos dados de registro (RDAP com fallback WHOIS).",
      inputRuleNote:
        "Dados de expiração só existem no nível do registro: subdomínios são reduzidos ao domínio registrável. Quando o registry redige a data, a resposta ainda é 200 com expiresAt: null e status \"unavailable\".",
      descriptions: {
        ...SHARED_FIELDS_PT,
        "params.domain": REGISTRATION_PARAM_PT,
        domain: REGISTRATION_DOMAIN_PT,
        source: SOURCE_PT,
        status:
          "ok quando a data de expiração foi encontrada; not_found quando o domínio não está registrado; unavailable (com aviso missing_data) quando a consulta funcionou mas o registry redigiu a data — os três são HTTP 200.",
        expiresAt: "Data de expiração (ISO 8601), ou null quando indisponível.",
        daysUntilExpiration:
          "Dias inteiros até a expiração, arredondados para cima, relativos a checkedAt. Negativo quando já expirou; null quando a data de expiração está indisponível.",
      },
    },
  },
};

// ---------------------------------------------------------------------------
// Catálogo de problemas — "quando acontece" localizado por code.
// ---------------------------------------------------------------------------

const PROBLEM_WHEN: Record<Locale, Record<ProblemCode, string>> = {
  en: {
    validation_error: "The domain path parameter is not a valid domain name, or a query parameter (like ?types=) has an unknown value.",
    unsupported_tld: "Registration data lookups (WHOIS, registrar, expiration) are not supported for this TLD.",
    endpoint_not_found: "No API endpoint matches this path. Check /api/openapi.json for the available endpoints.",
    method_not_allowed: "The endpoint exists but only supports GET, HEAD and OPTIONS. The Allow header lists the accepted methods.",
    rate_limited: "You exceeded the request limit. Respect the Retry-After header before retrying.",
    upstream_rate_limited: "The upstream registry is rate limiting lookups (this is their limit, not yours — that is why it is a 503, not a 429). Try again shortly.",
    upstream_timeout: "The registry or resolver did not respond in time. Try again shortly.",
    upstream_unavailable: "The upstream lookup service is unavailable. Try again shortly.",
    internal_error: "An unexpected error occurred on our side while processing the request.",
    invalid_api_key: "The presented API key is invalid or has been revoked. Anonymous requests do not need a key at all.",
  },
  pt: {
    validation_error: "O parâmetro de path domain não é um nome de domínio válido, ou um query param (como ?types=) tem valor desconhecido.",
    unsupported_tld: "Consultas de dados de registro (WHOIS, registrar, expiração) não são suportadas para este TLD.",
    endpoint_not_found: "Nenhum endpoint da API corresponde a este path. Veja /api/openapi.json para os endpoints disponíveis.",
    method_not_allowed: "O endpoint existe mas só suporta GET, HEAD e OPTIONS. O header Allow lista os métodos aceitos.",
    rate_limited: "Você excedeu o limite de requisições. Respeite o header Retry-After antes de tentar de novo.",
    upstream_rate_limited: "O registry upstream está limitando consultas (o limite é deles, não seu — por isso é 503, não 429). Tente de novo em instantes.",
    upstream_timeout: "O registry ou resolver não respondeu a tempo. Tente de novo em instantes.",
    upstream_unavailable: "O serviço de consulta upstream está indisponível. Tente de novo em instantes.",
    internal_error: "Um erro inesperado aconteceu do nosso lado ao processar a requisição.",
    invalid_api_key: "A API key apresentada é inválida ou foi revogada. Requisições anônimas não precisam de key nenhuma.",
  },
};

// ---------------------------------------------------------------------------
// Seções "API" (página de ferramenta + landing de categoria).
// ---------------------------------------------------------------------------

const API_DOCS: Record<Locale, ApiDocsContent> = {
  en: {
    copyLabel: "Copy",
    copiedLabel: "Copied",
    snippetsAriaLabel: "Code examples",
    table: {
      name: "Name",
      type: "Type",
      required: "Required",
      requiredYes: "Yes",
      requiredNo: "No",
      description: "Description",
      field: "Field",
      status: "Status",
      code: "Code",
      when: "When it happens",
      header: "Header",
      example: "Example",
    },
    toolSection: {
      heading: "API",
      requestTitle: "Request",
      exampleRequestTitle: "Example request",
      responseTitle: "Response",
      exampleResponseTitle: "Example response",
      exampleResponseCaption: "Real captured response for example.com.",
      errorsTitle: "Errors",
      errorsIntro:
        "Every non-2xx response is application/problem+json (RFC 9457). Match on the code member — type, title and detail may vary.",
      errorsCatalogLink: "Full error reference",
      rateLimitTitle: "Rate limits",
      rateLimitNote: "Anonymous requests are limited to {rpm} requests per minute per IP.",
      rateLimitLink: "Rate limit details",
      cacheNote: "Responses are CDN-cached; checkedAt tells you when the lookup actually ran.",
    },
    categorySection: {
      heading: "API",
      intro:
        "Free domain lookups over HTTPS: DNS records, WHOIS registration data, registrar and expiration — normalized JSON, no API key, no signup.",
      quickstartTitle: "Quickstart",
      quickstartIntro: "One GET request is all it takes — try it against example.com right now:",
      quickstartResponseCaption: "The response you should see (captured for example.com).",
      endpointsTitle: "Endpoints",
      endpointsIntro:
        "Four lookups, one shape philosophy: stable JSON, status inside the body, warnings for the gray areas. Each tool page documents its endpoint in detail.",
      errorsTitle: "Error reference",
      errorsIntro1:
        "Every non-2xx response from /api/v1 is an RFC 9457 problem details document (Content-Type: application/problem+json) with the standard members type, title, status, detail and instance, plus two extensions: code (the stable machine-readable key) and domain (when a domain was parsed from the path).",
      errorsIntro2:
        "Match your error handling on code and status. The type URI points to the matching section on this page; title and detail are prose and may be reworded without notice.",
      handlingTitle: "Handling errors in code",
      handlingIntro: "Check res.ok, parse the problem body, and branch on code:",
      rateLimitsTitle: "Rate limits",
      rateLimitsIntro:
        "The API is anonymous and free — no API key, no signup. In exchange, requests are fair-use limited per IP address so the service stays fast for everyone.",
      policyDescription:
        "Anonymous requests are limited to {rpm} requests per {window} seconds per IP address. The policy is named \"anon\" in the headers below. Limits are enforced at the edge (WAF) and may be tuned without notice — read the headers instead of hardcoding numbers.",
      wafNote:
        "Rate limiting is enforced at the edge (WAF), in front of the application. A separate 503 upstream_rate_limited exists for when the upstream registry limits us — that one is not about your usage.",
      headersTitle: "Headers",
      headersIntro: "Every /api/v1 response carries standard draft rate-limit headers:",
      policyHeaderDescription: "The policy that applies to you: quota (q) and window in seconds (w). Sent on every response.",
      rateLimitHeaderDescription: "Your current state: remaining requests (r) and seconds until reset (t). Sent when the backend counts requests itself.",
      retryAfterDescription: "On 429 responses: how many seconds to wait before retrying. Always respect it.",
      fairUseTitle: "Fair use",
      fairUse:
        "Respect Retry-After, back off exponentially on repeated 429s, and cache responses on your side — DNS and registration data change slowly (see the Cache-Control headers). Batch jobs should spread requests instead of bursting.",
      needMoreTitle: "Need more?",
      needMore: "If you need higher limits or want to monitor domains continuously with alerts, domain monitoring is the product surface built for that.",
      needMoreCta: "Domain monitoring",
      openapiTitle: "OpenAPI",
      openapiDescription: "The full machine-readable spec (OpenAPI 3.1) — generate clients, import into Postman/Insomnia, or diff for changes.",
      openapiCta: "Download OpenAPI 3.1",
    },
    mcpSection: {
      heading: "MCP server",
      intro:
        "The same lookups are also exposed as an MCP (Model Context Protocol) server, so AI coding agents — Claude Code, Cursor, Windsurf and any other MCP client — can run domain lookups natively while they work. Anonymous and read-only, like the REST API.",
      endpointLabel: "Endpoint",
      configTitle: "Connect your agent",
      configIntro: "In Claude Code it is a one-liner:",
      claudeCodeCaption: "Claude Code (CLI).",
      jsonConfigCaption: "JSON config for Cursor, Windsurf, project-level .mcp.json and other MCP clients.",
      toolsTitle: "Available tools",
      toolsIntro:
        "One tool per lookup — same inputs and the same JSON results documented on each tool page:",
      protocolNote:
        "Streamable HTTP transport, stateless: each call is a plain JSON-RPC POST — no session, no SSE stream. Tool definitions and result schemas derive from the same registry as the OpenAPI spec, so the two surfaces never drift.",
      limitsNote: "The MCP endpoint shares the anonymous fair-use policy of the REST API ({rpm} requests per {window} seconds per IP).",
      limitsLink: "See rate limits",
    },
  },
  pt: {
    copyLabel: "Copiar",
    copiedLabel: "Copiado",
    snippetsAriaLabel: "Exemplos de código",
    table: {
      name: "Nome",
      type: "Tipo",
      required: "Obrigatório",
      requiredYes: "Sim",
      requiredNo: "Não",
      description: "Descrição",
      field: "Campo",
      status: "Status",
      code: "Código",
      when: "Quando acontece",
      header: "Header",
      example: "Exemplo",
    },
    toolSection: {
      heading: "API",
      requestTitle: "Requisição",
      exampleRequestTitle: "Exemplo de requisição",
      responseTitle: "Resposta",
      exampleResponseTitle: "Exemplo de resposta",
      exampleResponseCaption: "Resposta real capturada para example.com.",
      errorsTitle: "Erros",
      errorsIntro:
        "Toda resposta não-2xx é application/problem+json (RFC 9457). Faça match no membro code — type, title e detail podem variar.",
      errorsCatalogLink: "Referência completa de erros",
      rateLimitTitle: "Limites de uso",
      rateLimitNote: "Requisições anônimas são limitadas a {rpm} requisições por minuto por IP.",
      rateLimitLink: "Detalhes dos limites",
      cacheNote: "Respostas passam por cache de CDN; checkedAt diz quando a consulta realmente rodou.",
    },
    categorySection: {
      heading: "API",
      intro:
        "Consultas de domínio gratuitas via HTTPS: registros DNS, dados de registro WHOIS, registrar e expiração — JSON normalizado, sem API key, sem cadastro.",
      quickstartTitle: "Comece em um minuto",
      quickstartIntro: "Um GET é tudo que você precisa — teste contra example.com agora:",
      quickstartResponseCaption: "A resposta que você deve ver (capturada para example.com).",
      endpointsTitle: "Endpoints",
      endpointsIntro:
        "Quatro consultas, uma mesma filosofia: JSON estável, status dentro do corpo, warnings para as zonas cinzentas. Cada página de ferramenta documenta seu endpoint em detalhe.",
      errorsTitle: "Referência de erros",
      errorsIntro1:
        "Toda resposta não-2xx de /api/v1 é um documento problem details da RFC 9457 (Content-Type: application/problem+json) com os membros padrão type, title, status, detail e instance, mais duas extensões: code (a chave estável legível por máquina) e domain (quando um domínio foi extraído do path).",
      errorsIntro2:
        "Faça o tratamento de erros com base em code e status. A URI type aponta para a seção correspondente nesta página; title e detail são prosa e podem mudar sem aviso.",
      handlingTitle: "Tratando erros em código",
      handlingIntro: "Cheque res.ok, faça parse do corpo problem e ramifique pelo code:",
      rateLimitsTitle: "Limites de uso",
      rateLimitsIntro:
        "A API é anônima e gratuita — sem API key, sem cadastro. Em troca, as requisições têm limite justo por endereço IP para o serviço continuar rápido para todo mundo.",
      policyDescription:
        "Requisições anônimas são limitadas a {rpm} requisições por {window} segundos por endereço IP. A política se chama \"anon\" nos headers abaixo. Os limites são aplicados na borda (WAF) e podem ser ajustados sem aviso — leia os headers em vez de fixar números no código.",
      wafNote:
        "O rate limiting é aplicado na borda (WAF), na frente da aplicação. Existe um 503 upstream_rate_limited separado para quando o registry upstream limita a gente — esse não é sobre o seu uso.",
      headersTitle: "Headers",
      headersIntro: "Toda resposta de /api/v1 carrega os headers padrão (draft) de rate limit:",
      policyHeaderDescription: "A política que se aplica a você: cota (q) e janela em segundos (w). Enviado em toda resposta.",
      rateLimitHeaderDescription: "Seu estado atual: requisições restantes (r) e segundos até o reset (t). Enviado quando o backend conta as requisições ele mesmo.",
      retryAfterDescription: "Em respostas 429: quantos segundos esperar antes de tentar de novo. Respeite sempre.",
      fairUseTitle: "Uso justo",
      fairUse:
        "Respeite o Retry-After, faça backoff exponencial em 429s repetidos e cacheie respostas do seu lado — dados DNS e de registro mudam devagar (veja os headers Cache-Control). Jobs em lote devem espaçar requisições em vez de rajadas.",
      needMoreTitle: "Precisa de mais?",
      needMore: "Se você precisa de limites maiores ou quer monitorar domínios continuamente com alertas, o monitoramento de domínios é a superfície do produto feita para isso.",
      needMoreCta: "Monitoramento de domínios",
      openapiTitle: "OpenAPI",
      openapiDescription: "A especificação completa legível por máquina (OpenAPI 3.1) — gere clients, importe no Postman/Insomnia ou faça diff de mudanças.",
      openapiCta: "Baixar OpenAPI 3.1",
    },
    mcpSection: {
      heading: "Servidor MCP",
      intro:
        "As mesmas consultas também estão expostas como um servidor MCP (Model Context Protocol), para agentes de código com IA — Claude Code, Cursor, Windsurf e qualquer outro cliente MCP — fazerem lookups de domínio nativamente enquanto trabalham. Anônimo e somente leitura, como a API REST.",
      endpointLabel: "Endpoint",
      configTitle: "Conecte seu agente",
      configIntro: "No Claude Code é uma linha só:",
      claudeCodeCaption: "Claude Code (CLI).",
      jsonConfigCaption: "Config JSON para Cursor, Windsurf, .mcp.json no projeto e outros clientes MCP.",
      toolsTitle: "Tools disponíveis",
      toolsIntro:
        "Uma tool por consulta — mesmas entradas e o mesmo JSON de resposta documentado na página de cada ferramenta:",
      protocolNote:
        "Transporte Streamable HTTP, stateless: cada chamada é um POST JSON-RPC simples — sem sessão, sem stream SSE. As definições de tool e os schemas de resposta derivam do mesmo registry que gera o OpenAPI, então as duas superfícies nunca divergem.",
      limitsNote: "O endpoint MCP compartilha a política anônima de uso justo da API REST ({rpm} requisições por {window} segundos por IP).",
      limitsLink: "Ver limites de uso",
    },
  },
};

export function getApiDocsContent(locale: Locale): ApiDocsContent {
  return API_DOCS[locale];
}

export function getEndpointDocContent(locale: Locale, slug: ApiDocSlug): EndpointDocContent {
  return ENDPOINT_CONTENT[locale][slug];
}

export function getProblemWhen(locale: Locale, code: ProblemCode): string {
  return PROBLEM_WHEN[locale][code];
}

/** Resolve uma descriptionKey do registry para a prosa localizada (fallback: description EN do schema). */
export function resolveFieldDescription(content: EndpointDocContent, key: string | undefined, fallback: string | undefined): string {
  if (key && content.descriptions[key]) return content.descriptions[key];
  return fallback ?? "";
}
