export type DomainToolSlug = "dns-lookup" | "whois" | "registrar" | "domain-expiration";

export const PUBLIC_DOMAIN_TOOL_SLUGS: readonly DomainToolSlug[] = [
  "dns-lookup",
  "whois",
  "registrar",
  "domain-expiration",
];

/**
 * Ferramentas que operam no nível do REGISTRO do domínio: URL com subdomínio
 * é canonicalizada (308) para o domínio registrável. DNS lookup fica de fora —
 * subdomínios têm registros DNS próprios.
 */
export const REGISTRATION_LEVEL_TOOL_SLUGS: readonly DomainToolSlug[] = [
  "whois",
  "registrar",
  "domain-expiration",
];

// Paths de rota agora derivam do catálogo central (src/modules/catalog/domain/registry.ts).
// Este módulo mantém só o vocabulário de slugs das ferramentas de domínio.
export function isDomainToolSlug(value: string): value is DomainToolSlug {
  return (PUBLIC_DOMAIN_TOOL_SLUGS as readonly string[]).includes(value);
}

export function isRegistrationLevelToolSlug(value: string): value is DomainToolSlug {
  return (REGISTRATION_LEVEL_TOOL_SLUGS as readonly string[]).includes(value);
}
