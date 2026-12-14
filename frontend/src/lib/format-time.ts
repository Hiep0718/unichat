/**
 * Formats an ISO-8601 timestamp into Vietnamese relative time.
 * Pure function — no external dependencies.
 *
 * @param isoString ISO-8601 date string from the server
 * @returns human-readable Vietnamese relative time string
 */
export function formatRelativeTime(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();

  if (diffMs < 0) {
    return 'Vừa xong';
  }

  const seconds = Math.floor(diffMs / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (seconds < 60) {
    return 'Vừa xong';
  }

  if (minutes < 60) {
    return `${minutes} phút trước`;
  }

  if (hours < 24) {
    return `${hours} giờ trước`;
  }

  if (days === 1) {
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `Hôm qua, ${hh}:${mm}`;
  }

  if (days < 7) {
    return `${days} ngày trước`;
  }

  if (days < 30) {
    const weeks = Math.floor(days / 7);
    return `${weeks} tuần trước`;
  }

  const dd = String(date.getDate()).padStart(2, '0');
  const mo = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mo}/${yyyy}`;
}

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

/** Whole calendar days from one date to another, whatever the hours. */
function calendarDaysBetween(from: Date, to: Date): number {
  const start = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const end = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((end - start) / 86_400_000);
}

/**
 * Formats the day and the clock time something happened, for a record the
 * reader may need to place exactly: "Hôm nay, 14:28", "Hôm qua, 23:55" or
 * "30/10/2026, 23:55".
 *
 * @param isoString ISO-8601 date string from the server
 * @param now the current moment, passed in so a test can fix it
 * @returns the day and the time, in the reader's time zone
 */
export function formatDayAndTime(isoString: string, now: Date = new Date()): string {
  const date = new Date(isoString);
  const clock = `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
  const days = calendarDaysBetween(date, now);

  if (days === 0) return `Hôm nay, ${clock}`;
  if (days === 1) return `Hôm qua, ${clock}`;
  return `${twoDigits(date.getDate())}/${twoDigits(date.getMonth() + 1)}/${date.getFullYear()}, ${clock}`;
}

/**
 * Formats an ISO-8601 timestamp as full Vietnamese date-time.
 *
 * @param isoString ISO-8601 date string from the server
 * @returns formatted date-time string (e.g. "24/08/2026, 14:30")
 */
export function formatFullDateTime(isoString: string): string {
  try {
    return new Date(isoString).toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}
