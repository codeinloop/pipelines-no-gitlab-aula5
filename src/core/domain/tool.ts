import type { Locale } from "@/shared/types/locale";

/**
 * Tool — entidade do catálogo público de ferramentas.
 * Representação canônica (multi-locale). DTO localizado deriva via `toToolDTO`.
 */
export interface Tool {
  readonly id: string;
  readonly slug: string;
  readonly name: { pt: string; en: string };
  readonly description: { pt: string; en: string };
  readonly icon: string;
  readonly category: string;
  readonly enabled: boolean;
  readonly order: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/**
 * DTO localizado retornado por `GET /api/tools` e consumido pela UI.
 * Sem campos `_pt`/`_en` — locale resolvido server-side.
 */
export interface ToolDTO {
  readonly slug: string;
  readonly name: string;
  readonly description: string;
  readonly icon: string;
  readonly category: string;
  readonly order: number;
}

export function toToolDTO(tool: Tool, locale: Locale): ToolDTO {
  return {
    slug: tool.slug,
    name: tool.name[locale],
    description: tool.description[locale],
    icon: tool.icon,
    category: tool.category,
    order: tool.order,
  };
}
