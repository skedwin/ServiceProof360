/** Date helpers — avoid timezone shifts from ISO timestamps like 2026-07-01T00:00:00.000000Z */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Extract YYYY-MM-DD from API date/datetime strings without timezone shifting. */
export function toDateInput(value?: string | null): string {
  if (!value) return '';
  const match = String(value).match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
}

/** Today's date as YYYY-MM-DD in the local calendar. */
export function todayInput(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Display date as "1 Jul 2026". */
export function formatDate(value?: string | null, empty = '—'): string {
  const iso = toDateInput(value);
  if (!iso) return empty;
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return empty;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** Display datetime in local locale, e.g. "1 Jul 2026, 14:30". */
export function formatDateTime(value?: string | null, empty = '—'): string {
  if (!value) return empty;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return formatDate(value, empty);
  return d.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Add calendar days to a YYYY-MM-DD date string (local, no timezone shift). */
export function addDaysInput(value: string, days: number): string {
  const iso = toDateInput(value);
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  const yy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}
