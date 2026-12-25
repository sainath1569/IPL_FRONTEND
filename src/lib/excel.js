// Excel / CSV round-trips. SheetJS is loaded on demand so it never weighs down the first page load.
const loadXlsx = () => import('xlsx');

/**
 * Download a workbook. sheets: [{ name, columns: [{ header, key | value(row), width? }], rows }]
 * Headers are human-readable and match what readSheet() expects back, so files can be edited and re-uploaded.
 */
export async function downloadWorkbook(filename, sheets) {
  const XLSX = await loadXlsx();
  const wb = XLSX.utils.book_new();
  const used = new Set();
  for (const sheet of sheets) {
    const aoa = [sheet.columns.map((c) => c.header)];
    for (const row of sheet.rows) aoa.push(sheet.columns.map((c) => cell(c.value ? c.value(row) : row[c.key])));
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = sheet.columns.map((c) => ({ wch: c.width || Math.max(10, c.header.length + 2) }));
    ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(0, aoa.length - 1), c: sheet.columns.length - 1 } }) };
    XLSX.utils.book_append_sheet(wb, ws, uniqueSheetName(sheet.name, used));
  }
  XLSX.writeFile(wb, safeFilename(filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`));
}

/**
 * Read the first sheet (or `sheetName`) of an .xlsx/.xls/.csv File into objects keyed by normalised header.
 * Returns { rows: [{ __row: excelRowNumber, ...values }], headers: string[] }.
 * Keys are normalised with normKey(): "Base price (L)" → "basepricel", "Player ID" → "playerid".
 */
export async function readSheet(file, { sheetName } = {}) {
  const XLSX = await loadXlsx();
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array', cellDates: true });
  const name = sheetName && wb.SheetNames.includes(sheetName) ? sheetName : wb.SheetNames[0];
  const ws = wb.Sheets[name];
  if (!ws) return { rows: [], headers: [] };
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', blankrows: false, raw: true });
  if (!aoa.length) return { rows: [], headers: [] };
  const headers = aoa[0].map((h) => String(h).trim());
  const keys = headers.map(normKey);
  const rows = [];
  aoa.slice(1).forEach((arr, i) => {
    if (arr.every((v) => String(v).trim() === '')) return;
    const obj = { __row: i + 2 };
    keys.forEach((k, j) => { if (k) obj[k] = typeof arr[j] === 'string' ? arr[j].trim() : arr[j]; });
    rows.push(obj);
  });
  return { rows, headers };
}

/** "Base price (L)" → "basepricel" */
export const normKey = (h) => String(h || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** First non-empty value among possible header spellings: pick(row, 'baseprice', 'basepricel', 'base') */
export function pick(row, ...keys) {
  for (const k of keys) {
    const v = row[normKey(k)];
    if (v !== undefined && v !== null && String(v).trim() !== '') return v;
  }
  return undefined;
}

/** "Yes"/"Y"/"true"/1/"Overseas" → true; "No"/"N"/"false"/0/"" → false; undefined stays undefined */
export function parseBool(v) {
  if (v === undefined || v === null || v === '') return undefined;
  if (typeof v === 'boolean') return v;
  const s = String(v).trim().toLowerCase();
  if (['yes', 'y', 'true', '1', 'overseas', 'capped'].includes(s)) return true;
  if (['no', 'n', 'false', '0', 'indian', 'uncapped'].includes(s)) return false;
  return undefined;
}

/** Money cell → integer lakhs. Accepts 50, "50", "50 L", "₹2 Cr", "2cr", "1.5 crore", "20 lakh". */
export function parseLakhs(v) {
  if (v === undefined || v === null || v === '') return undefined;
  if (typeof v === 'number') return Math.round(v);
  const s = String(v).toLowerCase().replace(/[₹,\s]/g, '');
  const m = s.match(/^(\d+(?:\.\d+)?)(cr|crore|crores|l|lakh|lakhs|lac|lacs)?$/);
  if (!m) return NaN;
  const n = parseFloat(m[1]);
  return Math.round(m[2] && m[2].startsWith('cr') ? n * 100 : n);
}

/** "CSK, MI" → ['CSK','MI'] */
export const parseList = (v) => (v === undefined || v === '' ? [] : String(v).split(/[,;|]/).map((s) => s.trim()).filter(Boolean));

/** Normalise a role cell to one of the four roles, or undefined. */
export function parseRole(v) {
  if (!v) return undefined;
  const s = String(v).toLowerCase().replace(/[^a-z]/g, '');
  if (s.includes('keep') || s === 'wk' || s.includes('wicket')) return 'Wicketkeeper';
  if (s.includes('all') || s === 'ar') return 'All-rounder';
  if (s.includes('bowl')) return 'Bowler';
  if (s.includes('bat')) return 'Batter';
  return undefined;
}

export const yesNo = (b) => (b ? 'Yes' : 'No');

function cell(v) {
  if (v === undefined || v === null) return '';
  if (Array.isArray(v)) return v.join(', ');
  if (typeof v === 'boolean') return yesNo(v);
  return v;
}

function uniqueSheetName(name, used) {
  let base = String(name || 'Sheet').replace(/[\\/?*[\]:]/g, ' ').slice(0, 28).trim() || 'Sheet';
  let n = base;
  for (let i = 2; used.has(n.toLowerCase()); i++) n = `${base.slice(0, 25)} ${i}`;
  used.add(n.toLowerCase());
  return n;
}

const safeFilename = (s) => s.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim();
