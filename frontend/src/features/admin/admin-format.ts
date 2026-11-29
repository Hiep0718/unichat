/**
 * Formatting helpers for Admin telemetry, percentages, durations, and actors.
 */

/** Formats a percentage to at most 2 decimal places without trailing float noise. */
export function formatAdminPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const rounded = Math.round(value * 100) / 100;
  return `${rounded}%`;
}

/** Formats milliseconds into readable milliseconds (< 1s) or seconds (≥ 1s). */
export function formatAdminDurationMs(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  if (value >= 1000) {
    return `${(value / 1000).toFixed(2)} s`;
  }
  return `${Math.round(value)} ms`;
}

/** Formats an ISO-8601 UTC timestamp (including nanosecond precision) to vi-VN. */
export function formatAdminTimestamp(iso: string | null | undefined): string {
  if (!iso) return '—';
  const normalized = iso.replace(/(\.\d{3})\d+Z$/, '$1Z');
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString('vi-VN');
}

/** Formats an audit event actor with human-readable displayName/email when known. */
export function formatAuditActor(event: {
  readonly actorId: string | null;
  readonly actorEmail?: string | null | undefined;
  readonly actorDisplayName?: string | null | undefined;
}): string {
  const name = event.actorDisplayName?.trim();
  const email = event.actorEmail?.trim();
  if (name && email && name !== email) return `${name} (${email})`;
  if (email) return email;
  if (name) return name;
  return event.actorId ?? 'Ẩn danh';
}

