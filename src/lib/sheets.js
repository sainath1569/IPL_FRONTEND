// Excel round-trips for players, auction lots and teams. Headers here = headers in the downloaded files,
// so a downloaded file can be edited in Excel and uploaded back unchanged.
import { api } from './api.js';
import { downloadWorkbook, parseBool, parseLakhs, parseList, parseRole, pick } from './excel.js';

const slug = (s) => String(s || 'auction').trim().replace(/\s+/g, '-').toLowerCase();
const num = (v) => (v === undefined || v === '' ? undefined : Number(v));

/** Load every page of /players for a query string (scope/filters). */
export async function fetchAllPlayers(query = 'scope=all') {
  const params = new URLSearchParams(query);
  params.set('limit', '100');
  const all = [];
  for (let page = 1; page <= 100; page++) {
    params.set('page', String(page));
    const res = await api.get(`/players?${params}`);
    all.push(...res.items);
    if (!res.items.length || all.length >= res.total) break;
  }
  return all;
}

/* ---------------- Players page ---------------- */
export const PLAYER_COLUMNS = [
  { header: 'ID', key: 'id', width: 26 },
  { header: 'Name', key: 'name', width: 26 },
  { header: 'Role', key: 'role', width: 14 },
  { header: 'Country', key: 'country', width: 16 },
  { header: 'Overseas', key: 'overseas', width: 10 },
  { header: 'Capped', key: 'capped', width: 10 },
  { header: 'Age', key: 'age', width: 8 },
  { header: 'Base price (L)', key: 'basePrice', width: 14 },
  { header: 'Image URL', key: 'imageUrl', width: 40 },
  { header: 'Previous teams', key: 'previousTeams', width: 26 },
];

export function downloadPlayers(players, filename = 'players.xlsx') {
  return downloadWorkbook(filename, [{ name: 'Players', columns: PLAYER_COLUMNS, rows: players }]);
}

export const downloadPlayerTemplate = () => downloadWorkbook('players-template.xlsx', [{
  name: 'Players', columns: PLAYER_COLUMNS,
  rows: [
    { name: 'Rohan Kumar', role: 'Batter', country: 'India', overseas: false, capped: false, age: 22, basePrice: 20 },
    { name: 'Sam Carter', role: 'Bowler', country: 'England', overseas: true, capped: true, age: 29, basePrice: 150, previousTeams: ['RCB', 'PBKS'] },
  ],
}]);

/** Excel row → { value: PlayerInput & {id?}, errors: string[] } */
export function parsePlayerRow(row) {
  const errors = [];
  const name = String(pick(row, 'name', 'playername', 'player') ?? `${pick(row, 'firstname') ?? ''} ${pick(row, 'surname', 'lastname') ?? ''}`).trim();
  const roleRaw = pick(row, 'role', 'specialism');
  const role = parseRole(roleRaw);
  const country = String(pick(row, 'country', 'nationality') ?? 'India').trim();
  const base = parseLakhs(pick(row, 'basepricel', 'baseprice', 'base', 'price'));
  const ageRaw = num(pick(row, 'age'));
  const overseas = parseBool(pick(row, 'overseas'));
  const imageUrl = String(pick(row, 'imageurl', 'image', 'photo') ?? '').trim();
  if (name.length < 2) errors.push('Name is missing');
  if (!role) errors.push(roleRaw ? `Role "${roleRaw}" is not Batter, Bowler, All-rounder or Wicketkeeper` : 'Role is missing');
  if (base === undefined) errors.push('Base price is missing');
  else if (!(base > 0)) errors.push('Base price must be a number of lakhs, e.g. 20 or "2 Cr"');
  if (ageRaw !== undefined && !(ageRaw >= 10 && ageRaw <= 60)) errors.push('Age must be between 10 and 60');
  const id = String(pick(row, 'id', 'playerid') ?? '').trim();
  return {
    errors,
    value: {
      ...(id ? { id } : {}),
      name, role: role || 'Batter', country,
      overseas: overseas ?? country.toLowerCase() !== 'india',
      capped: parseBool(pick(row, 'capped', 'category')) ?? false,
      age: ageRaw !== undefined && ageRaw >= 10 && ageRaw <= 60 ? Math.round(ageRaw) : null,
      basePrice: base > 0 ? base : 0,
      imageUrl: /^https?:\/\//i.test(imageUrl) ? imageUrl : null,
      previousTeams: parseList(pick(row, 'previousteams', 'previousiplteams', 'teams')),
    },
  };
}

/* ---------------- Auction players (lots) ---------------- */
export const LOT_COLUMNS = [
  { header: 'Player ID', key: 'playerId', width: 26 },
  { header: 'Name', key: 'name', width: 26 },
  { header: 'Role', key: 'role', width: 14 },
  { header: 'Country', key: 'country', width: 16 },
  { header: 'Overseas', key: 'overseas', width: 10 },
  { header: 'Set', key: 'set', width: 16 },
  { header: 'Order', key: 'order', width: 8 },
  { header: 'Base price (L)', key: 'basePrice', width: 14 },
];

/** entries: [{ playerId, name, role, country, overseas, set, basePrice }] in auction order. */
export function downloadLots(auctionName, entries) {
  const counter = {};
  const rows = entries.map((e) => ({ ...e, order: (counter[e.set] = (counter[e.set] || 0) + 1) }));
  return downloadWorkbook(`${slug(auctionName)}-players.xlsx`, [{ name: 'Players', columns: LOT_COLUMNS, rows }]);
}

export function parseLotRow(row) {
  const errors = [];
  const playerId = String(pick(row, 'playerid', 'id') ?? '').trim();
  const name = String(pick(row, 'name', 'playername', 'player') ?? '').trim();
  const roleRaw = pick(row, 'role', 'specialism');
  const role = parseRole(roleRaw);
  const country = String(pick(row, 'country') ?? 'India').trim();
  const base = parseLakhs(pick(row, 'basepricel', 'baseprice', 'base', 'price'));
  const orderRaw = num(pick(row, 'order'));
  if (!playerId && name.length < 2) errors.push('Name is missing');
  if (!playerId && !role && roleRaw) errors.push(`Role "${roleRaw}" is not Batter, Bowler, All-rounder or Wicketkeeper`);
  if (base !== undefined && !(base > 0)) errors.push('Base price must be a number of lakhs, e.g. 20 or "2 Cr"');
  if (orderRaw !== undefined && !Number.isFinite(orderRaw)) errors.push('Order must be a number');
  return {
    errors,
    value: {
      playerId: playerId || null, name, role, country,
      overseas: parseBool(pick(row, 'overseas')),
      set: String(pick(row, 'set') ?? 'Main').trim() || 'Main',
      order: orderRaw, basePrice: base > 0 ? base : undefined, row: row.__row,
    },
  };
}

const key = (name, country) => `${String(name).trim().toLowerCase()}|${String(country || '').trim().toLowerCase()}`;

/**
 * Turns parsed lot rows into auction entries:
 * Player ID → existing player; else name+country match in library/mine; else create via /players/bulk.
 * Rows are ordered by set (first appearance) then Order (blank = keep sheet order).
 * Returns { entries, created, matched, skipped: [{ index, reason }] } (index = position in `rows`).
 */
export async function resolveLotRows(rows) {
  const players = await fetchAllPlayers('scope=all');
  const byId = new Map(players.map((p) => [p.id, p]));
  const byKey = new Map();
  for (const p of players) {
    const k = key(p.name, p.country);
    // Prefer my own copy over the library one.
    if (!byKey.has(k) || p.owner) byKey.set(k, p);
  }
  const resolved = new Array(rows.length).fill(null);
  const skipped = [];
  const toCreate = [];
  let matched = 0;
  rows.forEach((r, i) => {
    if (r.playerId && byId.has(r.playerId)) { resolved[i] = byId.get(r.playerId); matched++; return; }
    const hit = r.name && byKey.get(key(r.name, r.country));
    if (hit) { resolved[i] = hit; matched++; return; }
    if (!r.name || !r.role) { skipped.push({ index: i, reason: r.playerId ? 'Player ID not found and no name/role to create it' : 'Role is needed to create a new player' }); return; }
    toCreate.push(i);
  });
  let created = 0;
  if (toCreate.length) {
    const res = await api.post('/players/bulk', {
      players: toCreate.map((i) => {
        const r = rows[i];
        return { name: r.name, role: r.role, country: r.country || 'India', overseas: r.overseas ?? (r.country || 'India').toLowerCase() !== 'india', capped: false, basePrice: r.basePrice || 20, previousTeams: [] };
      }),
    });
    toCreate.forEach((rowIdx, j) => {
      const id = res.ids?.[j];
      if (!id) { skipped.push({ index: rowIdx, reason: res.skipped?.find((s) => s.index === j)?.reason || 'Could not create player' }); return; }
      const r = rows[rowIdx];
      resolved[rowIdx] = { id, name: r.name, role: r.role, country: r.country || 'India', overseas: r.overseas ?? (r.country || 'India').toLowerCase() !== 'india', imageUrl: null, basePrice: r.basePrice || 20 };
      created++;
    });
  }
  // Group by set in first-appearance order, then sort by Order inside each set (stable for blanks).
  const setOrder = [];
  const groups = new Map();
  const seen = new Set();
  rows.forEach((r, i) => {
    const p = resolved[i];
    if (!p) return;
    if (seen.has(p.id)) { skipped.push({ index: i, reason: 'Same player appears twice; the first row is kept' }); return; }
    seen.add(p.id);
    if (!groups.has(r.set)) { groups.set(r.set, []); setOrder.push(r.set); }
    groups.get(r.set).push({ r, p, i });
  });
  const entries = [];
  for (const s of setOrder) {
    const g = groups.get(s);
    const sorted = g.map((x, pos) => ({ ...x, pos })).sort((a, b) => (a.r.order ?? Infinity) - (b.r.order ?? Infinity) || a.pos - b.pos);
    for (const { r, p } of sorted) {
      entries.push({
        playerId: p.id, name: p.name, role: p.role, country: p.country, overseas: p.overseas, capped: p.capped,
        imageUrl: p.imageUrl, basePrice: r.basePrice || p.basePrice || 20, set: s,
      });
    }
  }
  return { entries, created, matched, skipped };
}

/** Saves entries as the auction's lots (PUT replaces the list). */
export function saveLots(auctionId, entries) {
  const counter = {};
  return api.put(`/auctions/${auctionId}/lots`, {
    lots: entries.map((e) => ({ playerId: e.playerId, basePrice: Number(e.basePrice), set: e.set, order: (counter[e.set] = (counter[e.set] || 0) + 1) })),
  });
}

/* ---------------- Teams ---------------- */
export const TEAM_COLUMNS = [
  { header: 'Team ID', key: 'id', width: 26 },
  { header: 'Name', key: 'name', width: 24 },
  { header: 'Short name', key: 'shortName', width: 11 },
  { header: 'Colour', key: 'color', width: 10 },
  { header: 'Phone', key: 'phone', width: 16 },
  { header: 'Owner email', value: (t) => t.ownerEmail || '', width: 28 },
  { header: 'Status', key: 'status', width: 11 },
  { header: 'Spent (L)', key: 'spent', width: 10 },
  { header: 'Remaining (L)', key: 'remaining', width: 13 },
  { header: 'Players', key: 'count', width: 9 },
  { header: 'Overseas', key: 'overseasCount', width: 10 },
];

export const downloadTeams = (auctionName, teams) =>
  downloadWorkbook(`${slug(auctionName)}-teams.xlsx`, [{ name: 'Teams', columns: TEAM_COLUMNS, rows: teams }]);

export function parseTeamRow(row) {
  const errors = [];
  const name = String(pick(row, 'name', 'teamname', 'team') ?? '').trim();
  const shortName = String(pick(row, 'shortname', 'short', 'code') ?? '').trim().toUpperCase();
  const colorRaw = String(pick(row, 'colour', 'color') ?? '').trim();
  const email = String(pick(row, 'owneremail', 'email') ?? '').trim();
  if (name.length < 2) errors.push('Team name is missing');
  if (shortName.length > 4) errors.push('Short name must be 4 characters or fewer');
  if (email && !/^\S+@\S+\.\S+$/.test(email)) errors.push('Owner email is not valid');
  const color = /^#?[0-9a-f]{6}$/i.test(colorRaw) ? (colorRaw.startsWith('#') ? colorRaw : `#${colorRaw}`) : undefined;
  const id = String(pick(row, 'teamid', 'id') ?? '').trim();
  return {
    errors,
    value: {
      ...(id ? { id } : {}), name,
      ...(shortName ? { shortName } : {}), ...(color ? { color } : {}),
      ...(pick(row, 'phone') !== undefined ? { phone: String(pick(row, 'phone')).trim() } : {}),
      ...(email ? { ownerEmail: email } : {}),
    },
  };
}
