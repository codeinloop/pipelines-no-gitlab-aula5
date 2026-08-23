import type { DnsLookupResult, WhoisLookupResult } from "../../domain/lookup-types";

export interface DnsLookupPort {
  lookup(domain: string): Promise<DnsLookupResult>;
  /** Reverse DNS (PTR) para um IP normalizado. */
  reverse(ip: string): Promise<DnsLookupResult>;
}

export interface RdapLookupPort {
  lookup(domain: string): Promise<WhoisLookupResult>;
  /** Alocação de rede de um IP via RDAP (`/ip/{ip}`, bootstrap ipv4/ipv6). */
  lookupIp(ip: string): Promise<WhoisLookupResult>;
}

export interface WhoisLookupPort {
  lookup(domain: string): Promise<WhoisLookupResult>;
}
