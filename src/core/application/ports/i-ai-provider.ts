/**
 * Placeholder Port para provedores de IA — esqueleto pra ferramentas futuras.
 * Mantido aqui pra documentar o ACL (anti-corruption layer) entre módulos
 * e SDKs externos (OpenAI, Anthropic, etc.).
 *
 * Implementações concretas vivem em `src/infra/ai/<provider>.ts` e são
 * registradas conforme cada SDD de ferramenta concreta.
 */
export interface IAIProvider {
  readonly name: string;
  complete(prompt: string, options?: AICompletionOptions): Promise<string>;
}

export interface AICompletionOptions {
  readonly model?: string;
  readonly temperature?: number;
  readonly maxTokens?: number;
}
