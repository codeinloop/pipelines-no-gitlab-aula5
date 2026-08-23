import type { IToolRepo } from "@/core/application/ports/i-tool-repo";
import type { Tool } from "@/core/domain/tool";

const now = new Date("2026-07-06T00:00:00.000Z");

const STATIC_TOOLS: ReadonlyArray<Tool> = [
  {
    id: "domain-tools",
    slug: "domain-tools",
    name: { pt: "Domain Tools", en: "Domain Tools" },
    description: {
      pt: "DNS, WHOIS, registrar, expiração e monitoramento de domínios em um só lugar.",
      en: "DNS, WHOIS, registrar, expiration, and domain monitoring in one place.",
    },
    icon: "Globe2",
    category: "domains",
    enabled: true,
    order: 10,
    createdAt: now,
    updatedAt: now,
  },
];

/**
 * STUB — track-app placeholder enquanto track-infra não entrega `tool-repo.prisma.ts`.
 * Mantém um catálogo estático para o MVP de ferramentas de domínio.
 *
 * Track-infra: substituir uso por `ToolRepoPrisma` no factory abaixo.
 */
class ToolRepoStub implements IToolRepo {
  async listEnabled(): Promise<ReadonlyArray<Tool>> {
    return STATIC_TOOLS.filter((tool) => tool.enabled).sort((a, b) => a.order - b.order);
  }

  async findEnabledBySlug(slug: string): Promise<Tool | null> {
    return STATIC_TOOLS.find((tool) => tool.enabled && tool.slug === slug) ?? null;
  }
}

let cached: IToolRepo | undefined;

export function getToolRepo(): IToolRepo {
  if (!cached) {
    cached = new ToolRepoStub();
  }
  return cached;
}
