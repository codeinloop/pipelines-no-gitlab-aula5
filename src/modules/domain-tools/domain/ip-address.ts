/**
 * Aritmética pura de IP (v4/v6) — parse/normalização e containment em CIDR.
 *
 * Usado pela classificação de alvo (`lookup-target.ts`) e pelo adapter RDAP de
 * IP (`rdap-fetch-adapter.ts`, longest-prefix match no bootstrap ipv4/ipv6 da
 * IANA). Sem dependências: IPs viram `bigint` (v4 = 32 bits, v6 = 128 bits)
 * para um único caminho de comparação.
 */

// Literais BigInt (`0n`) exigem target ES2020; o projeto fixa ES2017, então
// usamos `BigInt(...)` via constantes nomeadas.
const ZERO = BigInt(0);
const ONE = BigInt(1);
const BYTE = BigInt(8);
const HEXTET = BigInt(16);
const HEXTET_MASK = BigInt(0xffff);

export type IpVersion = 4 | 6;

export interface ParsedIp {
  readonly version: IpVersion;
  /** Valor numérico: 32 bits (v4) ou 128 bits (v6). */
  readonly value: bigint;
  /** Forma canônica em texto (v4 sem zeros à esquerda; v6 comprimido, RFC 5952). */
  readonly normalized: string;
}

const V4_OCTETS = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/u;
const V6_CHARS = /^[0-9a-f:.]+$/u;
const V6_GROUP = /^[0-9a-f]{1,4}$/u;

/** Tenta IPv4, depois IPv6. Retorna null quando não é um IP válido. */
export function parseIp(input: string): ParsedIp | null {
  return parseIpv4(input) ?? parseIpv6(input);
}

export function parseIpv4(input: string): ParsedIp | null {
  const match = V4_OCTETS.exec(input.trim());
  if (!match) return null;

  let value = ZERO;
  const octets: number[] = [];
  for (let i = 1; i <= 4; i += 1) {
    const token = match[i];
    // Zeros à esquerda são ambíguos (octal) — recusa `08`, `010`.
    if (token.length > 1 && token.startsWith("0")) return null;
    const octet = Number(token);
    if (octet > 255) return null;
    octets.push(octet);
    value = (value << BYTE) | BigInt(octet);
  }

  return { version: 4, value, normalized: octets.join(".") };
}

export function parseIpv6(input: string): ParsedIp | null {
  const str = input.trim().toLowerCase();
  if (str.length === 0 || !V6_CHARS.test(str)) return null;

  const parts = str.split("::");
  if (parts.length > 2) return null; // `::` só pode aparecer uma vez

  let groups: bigint[];
  if (parts.length === 2) {
    const head = parseIpv6Groups(parts[0], false);
    const tail = parseIpv6Groups(parts[1], true);
    if (!head || !tail) return null;

    const total = head.length + tail.length;
    if (total > 7) return null; // `::` precisa cobrir ao menos um grupo zero
    groups = [...head, ...new Array<bigint>(8 - total).fill(ZERO), ...tail];
  } else {
    const all = parseIpv6Groups(parts[0], true);
    if (!all || all.length !== 8) return null;
    groups = all;
  }

  let value = ZERO;
  for (const group of groups) value = (value << HEXTET) | group;

  return { version: 6, value, normalized: normalizeIpv6(groups) };
}

/** Grupos de um segmento IPv6; o último token pode ser IPv4 embutido quando `allowV4`. */
function parseIpv6Groups(segment: string, allowV4: boolean): bigint[] | null {
  if (segment === "") return [];

  const tokens = segment.split(":");
  const groups: bigint[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    const isLast = i === tokens.length - 1;

    if (allowV4 && isLast && token.includes(".")) {
      const v4 = parseIpv4(token);
      if (!v4) return null;
      groups.push((v4.value >> HEXTET) & HEXTET_MASK, v4.value & HEXTET_MASK);
      continue;
    }

    if (!V6_GROUP.test(token)) return null;
    groups.push(BigInt(Number.parseInt(token, 16)));
  }

  return groups;
}

/** Forma comprimida canônica (RFC 5952): maior sequência de grupos zero vira `::`. */
function normalizeIpv6(groups: ReadonlyArray<bigint>): string {
  const hextets = groups.map((group) => group.toString(16));

  let bestStart = -1;
  let bestLen = 0;
  let runStart = -1;
  let runLen = 0;
  for (let i = 0; i < hextets.length; i += 1) {
    if (hextets[i] === "0") {
      if (runStart === -1) runStart = i;
      runLen += 1;
      if (runLen > bestLen) {
        bestLen = runLen;
        bestStart = runStart;
      }
    } else {
      runStart = -1;
      runLen = 0;
    }
  }

  if (bestLen < 2) return hextets.join(":");

  const head = hextets.slice(0, bestStart).join(":");
  const tail = hextets.slice(bestStart + bestLen).join(":");
  return `${head}::${tail}`;
}

/** True quando `ip` está contido no `cidr` (ex.: `8.8.8.0/24`, `2001:4800::/23`). */
export function ipInCidr(ip: ParsedIp, cidr: string): boolean {
  const prefix = cidrPrefixLength(ip.version, cidr);
  if (prefix === null) return false;

  const network = ip.version === 4 ? parseIpv4(cidrNetwork(cidr)) : parseIpv6(cidrNetwork(cidr));
  if (!network || network.version !== ip.version) return false;

  if (prefix === 0) return true;
  const shift = BigInt((ip.version === 4 ? 32 : 128) - prefix);
  return ip.value >> shift === network.value >> shift;
}

/**
 * Maior prefixo entre `cidrs` que contém `ip`, ou null. Usado para escolher o
 * serviço RDAP mais específico no bootstrap de IP (sub-delegações sobrepostas).
 */
export function longestPrefixMatch(ip: ParsedIp, cidrs: ReadonlyArray<string>): number | null {
  let best: number | null = null;
  for (const cidr of cidrs) {
    if (!ipInCidr(ip, cidr)) continue;
    const prefix = cidrPrefixLength(ip.version, cidr);
    if (prefix !== null && (best === null || prefix > best)) best = prefix;
  }
  return best;
}

/**
 * CIDR que cobre exatamente o intervalo [start, end] quando ele é um bloco
 * alinhado a potência de dois; null caso contrário. Fallback para derivar o
 * `cidr` do RDAP quando `cidr0_cidrs` está ausente.
 */
export function cidrFromRange(start: string, end: string): string | null {
  const from = parseIp(start);
  const to = parseIp(end);
  if (!from || !to || from.version !== to.version) return null;

  const size = to.value - from.value + ONE;
  if (size <= ZERO || (size & (size - ONE)) !== ZERO) return null; // precisa ser potência de dois

  const bits = BigInt(from.version === 4 ? 32 : 128);
  let prefix = bits;
  for (let remaining = size; remaining > ONE; remaining >>= ONE) prefix -= ONE;

  // O bloco precisa estar alinhado ao prefixo.
  const shift = bits - prefix;
  if (shift > ZERO && (from.value & ((ONE << shift) - ONE)) !== ZERO) return null;

  return `${from.normalized}/${prefix}`;
}

function cidrNetwork(cidr: string): string {
  return cidr.split("/")[0] ?? "";
}

function cidrPrefixLength(version: IpVersion, cidr: string): number | null {
  const raw = cidr.split("/")[1];
  if (raw === undefined) return null;
  const prefix = Number(raw);
  const max = version === 4 ? 32 : 128;
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > max) return null;
  return prefix;
}
