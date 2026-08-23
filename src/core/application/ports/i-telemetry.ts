/**
 * Port para telemetria/observabilidade. Implementação concreta em
 * `src/infra/telemetry/sentry.ts` (track infra).
 *
 * Mantém o domínio independente do SDK específico (Sentry, Datadog, etc.).
 */
export interface ITelemetry {
  captureError(error: unknown, context?: TelemetryContext): void;
  captureMessage(message: string, context?: TelemetryContext): void;
}

export interface TelemetryContext {
  readonly tags?: Readonly<Record<string, string>>;
  readonly extra?: Readonly<Record<string, unknown>>;
}
