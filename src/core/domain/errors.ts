/**
 * Erros de domínio. Não dependem de framework.
 * Adapters em `infra/` e handlers em `app/api/` traduzem para HTTP/UI.
 */

export class DomainError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
  }
}

export class NotFoundError extends DomainError {
  constructor(entity: string, id: string) {
    super("not_found", `${entity} not found: ${id}`);
  }
}

export class ServiceUnavailableError extends DomainError {
  constructor(service: string, cause?: unknown) {
    super("service_unavailable", `${service} is unavailable`);
    if (cause !== undefined) {
      this.cause = cause;
    }
  }
}

export class ValidationError extends DomainError {
  readonly invalidParams: ReadonlyArray<{ field: string; reason: string }>;

  constructor(invalidParams: ReadonlyArray<{ field: string; reason: string }>) {
    super("validation_error", "validation failed");
    this.invalidParams = invalidParams;
  }
}
