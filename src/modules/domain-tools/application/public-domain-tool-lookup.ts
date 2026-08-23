import type {
  DnsLookupResult,
  DomainExpirationResult,
  RegistrarLookupResult,
  WhoisLookupResult,
} from "../domain/lookup-types";
import type { DomainToolSlug } from "../domain/tool-routes";
import type { DomainLookupService } from "./domain-lookup-service";

export type PublicDomainToolLookupResult =
  | DnsLookupResult
  | WhoisLookupResult
  | RegistrarLookupResult
  | DomainExpirationResult;

export async function lookupPublicDomainTool(
  service: DomainLookupService,
  tool: DomainToolSlug,
  domain: string
): Promise<PublicDomainToolLookupResult> {
  switch (tool) {
    case "dns-lookup":
      return service.dns.lookup(domain);
    case "whois":
      return service.whois.lookup(domain);
    case "registrar":
      return service.registrar.lookup(domain);
    case "domain-expiration":
      return service.expiration.lookup(domain);
  }
}
