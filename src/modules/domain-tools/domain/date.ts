const DAY_MS = 24 * 60 * 60 * 1000;

export function parseDateToIso(value: string | null | undefined): string | null {
  if (!value) return null;

  const normalized = value
    .trim()
    .replace(/\s+\(.+?\)$/u, "")
    .replace(/\s+UTC$/iu, "Z")
    .replace(/\s+GMT$/iu, "Z");

  if (normalized.length === 0) return null;

  const parsed = Date.parse(normalized);
  if (Number.isNaN(parsed)) return null;

  return new Date(parsed).toISOString();
}

export function daysUntil(dateIso: string | null | undefined, now = new Date()): number | null {
  if (!dateIso) return null;

  const time = Date.parse(dateIso);
  if (Number.isNaN(time)) return null;

  return Math.ceil((time - now.getTime()) / DAY_MS);
}
