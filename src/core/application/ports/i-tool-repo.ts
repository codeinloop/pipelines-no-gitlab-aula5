import type { Tool } from "@/core/domain/tool";

/**
 * Port para acesso a tools. Implementada por Adapters em `infra/db/`.
 */
export interface IToolRepo {
  /**
   * Lista tools habilitadas, ordenadas por `order` ASC, `createdAt` ASC como tiebreaker.
   * Pode lançar `ServiceUnavailableError` se o backend estiver fora.
   */
  listEnabled(): Promise<ReadonlyArray<Tool>>;

  /**
   * Retorna tool habilitada por slug, ou `null` se não existir/desabilitada.
   */
  findEnabledBySlug(slug: string): Promise<Tool | null>;
}
