/**
 * Returns YYYY-MM-DD in the user's local timezone (avoids UTC midnight date-shift).
 */
export function getLocalIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Checks YYYY-MM-DD format AND verifies it is a real calendar date (e.g., rejects 2026-02-30).
 */
export function isValidIsoDate(dateStr: string): boolean {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [yStr, mStr, dStr] = dateStr.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const check = new Date(Date.UTC(y, m - 1, d));
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === m - 1 &&
    check.getUTCDate() === d
  );
}

/**
 * Parses numeric input safely:
 * - Returns NaN for empty / whitespace / non-numeric strings (unlike Number("") === 0)
 * - Normalizes Indonesian comma decimal separators (e.g., "12,5" -> 12.5)
 */
export function parseLocaleNumber(raw: string | number | null | undefined): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : Number.NaN;
  }
  if (typeof raw !== 'string') return Number.NaN;
  const trimmed = raw.trim().replace(/\s+/g, '');
  if (!trimmed) return Number.NaN;

  // Handle decimal comma vs thousands separators safely
  let normalized = trimmed;
  if (trimmed.includes(',') && trimmed.includes('.')) {
    // Whichever appears last is the decimal separator
    if (trimmed.lastIndexOf(',') > trimmed.lastIndexOf('.')) {
      normalized = trimmed.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = trimmed.replace(/,/g, '');
    }
  } else if (trimmed.includes(',')) {
    // Treat comma as decimal separator when single comma is used (e.g. "12,5" or "0,5")
    const parts = trimmed.split(',');
    if (parts.length === 2) {
      normalized = `${parts[0]}.${parts[1]}`;
    } else {
      normalized = trimmed.replace(/,/g, '');
    }
  } else if (/^-?\d{1,3}(\.\d{3}){2,}$/.test(trimmed)) {
    // Unambiguous Indonesian multi-group dot thousands separator (e.g. "1.500.000")
    normalized = trimmed.replace(/\./g, '');
  }

  const num = Number(normalized);
  return Number.isFinite(num) ? num : Number.NaN;
}

export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
