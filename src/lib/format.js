// Money is always an integer number of lakhs. 100 L = 1 Cr.
export function money(lakhs) {
  if (lakhs == null || Number.isNaN(lakhs)) return '—';
  const n = Number(lakhs);
  if (Math.abs(n) >= 100) {
    return `₹${Number((n / 100).toFixed(2))} Cr`;
  }
  return `₹${n} L`;
}

/** Split for big displays: { value: '1.25', unit: 'Cr' } */
export function moneyParts(lakhs) {
  const n = Number(lakhs || 0);
  if (n >= 100) return { value: String(Number((n / 100).toFixed(2))), unit: 'Cr' };
  return { value: String(n), unit: 'L' };
}

export const crToLakhs = (cr) => Math.round(Number(cr) * 100);
export const lakhsToCr = (l) => Number(l) / 100;

export function dateTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

export function dateOnly(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function relative(iso) {
  if (!iso) return '';
  const diff = new Date(iso).getTime() - Date.now();
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  if (abs < 60e3) return rtf.format(Math.round(diff / 1e3), 'second');
  if (abs < 3600e3) return rtf.format(Math.round(diff / 60e3), 'minute');
  if (abs < 86400e3) return rtf.format(Math.round(diff / 3600e3), 'hour');
  return rtf.format(Math.round(diff / 86400e3), 'day');
}

export function initials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('') || '?';
}

export const TEAM_COLORS = ['#f5b83d', '#3b82f6', '#ef4444', '#22c55e', '#a855f7', '#f97316', '#14b8a6', '#eab308', '#ec4899', '#0ea5e9', '#84cc16', '#e11d48', '#6366f1', '#10b981', '#f43f5e', '#8b5cf6'];

/** Readable text colour (#000/#fff) on top of a team colour. */
export function onColor(hex = '#888888') {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#0a1120' : '#ffffff';
}

export const ROLES = ['Batter', 'Bowler', 'All-rounder', 'Wicketkeeper'];

export const STATUS_LABEL = { draft: 'Draft', upcoming: 'Upcoming', live: 'Live', paused: 'Paused', completed: 'Completed' };

const DEFAULT_INCREMENTS = [
  { upto: 100, step: 5 },
  { upto: 200, step: 10 },
  { upto: 500, step: 20 },
  { upto: null, step: 25 },
];

/** Step to add on top of `amount`; mirrors the server's stepFor. */
export function stepFor(amount, increments) {
  const list = increments?.length ? increments : DEFAULT_INCREMENTS;
  for (const inc of list) if (inc.upto == null || amount < inc.upto) return inc.step;
  return list[list.length - 1].step;
}

/** One step down from `amount`, never below `floor`. */
export function stepDown(amount, floor, increments) {
  let x = floor;
  while (x + stepFor(x, increments) < amount) x += stepFor(x, increments);
  return Math.max(floor, Math.min(x, amount));
}
