// Excel round-trips for players, auction lots and teams. Headers here = headers in the downloaded files,
// so a downloaded file can be edited in Excel and uploaded back unchanged.
import { api } from './api.js';
import { downloadWorkbook, parseBool, parseLakhs, parseList, parseRole, pick } from './excel.js';

const slug = (s) => String(s || 'auction').trim().replace(/\s+/g, '-').toLowerCase();
const num = (v) => (v === undefined || v === '' ? undefined : Number(v));

/*
 * Column guides: shown in the upload window and written into every template as a "How to fill" sheet,
 * so the same instructions travel with the file. [column, 'Required' | 'Optional', what to write, example]
 */
const MONEY_HELP = 'Lakhs as a plain number, or crores with "Cr". 20 = ₹20 L, 150 = ₹1.5 Cr, "2 Cr" = ₹2 Cr';
const ROLE_HELP = 'One of: Batter, Bowler, All-rounder, Wicketkeeper (WK and AR also work)';
const YES_NO = 'Yes or No';

export const PLAYER_GUIDE = [
  ['Name', 'Required', 'Player\'s full name', 'Virat Kohli'],
  ['Role', 'Required', ROLE_HELP, 'Batter'],
  ['Base price (L)', 'Required', MONEY_HELP, '200'],
  ['Country', 'Optional', 'Blank means India', 'India'],
  ['Overseas', 'Optional', `${YES_NO}. Blank: Yes for any country other than India`, 'No'],
  ['Capped', 'Optional', `${YES_NO}: has the player played for their country? Blank means No`, 'Yes'],
  ['Age', 'Optional', 'A number', '36'],
  ['Image URL', 'Optional', 'A direct link to the photo (right-click a photo → Copy image address). It is saved into the app, so it keeps working. Blank keeps the current photo', 'https://…/kohli.png'],
  ['Previous teams', 'Optional', 'Short names separated by commas', 'RCB, DC'],
  ['ID', 'Leave as is', 'Filled in when you download players. Keep it to update the same player; leave blank for new players', ''],
];

export const LOT_GUIDE = [
  ['Name', 'Required', 'Player\'s full name. Players already in the app are matched by name + country, and the other columns you fill in update their details', 'Virat Kohli'],
  ['Role', 'Required for new players', ROLE_HELP, 'Batter'],
  ['Base price (L)', 'Optional', `${MONEY_HELP}. Blank uses the player's own base price`, '200'],
  ['Set', 'Optional', 'Players come up set by set, in the order sets first appear in the sheet. Blank means Main', 'Marquee'],
  ['Order', 'Optional', 'Position inside the set (1, 2, 3…). Blank keeps the sheet order', '1'],
  ['Country', 'Optional', 'Blank means India', 'India'],
  ['Overseas', 'Optional', `${YES_NO}. Blank: Yes for any country other than India`, 'No'],
  ['Capped', 'Optional', `${YES_NO}. Shown on the projector as Capped / Uncapped`, 'Yes'],
  ['Age', 'Optional', 'A number', '36'],
  ['Image URL', 'Optional', 'A direct link to the photo. It is saved into the app. A new link replaces the player\'s current photo; blank keeps it', 'https://…/kohli.png'],
  ['Player ID', 'Leave as is', 'Filled in when you download the auction\'s players. Keep it to match the player exactly', ''],
];

export const TEAM_GUIDE = [
  ['Name', 'Required', 'Team name', 'Chennai Super Kings'],
  ['Short name', 'Optional', 'Up to 4 letters, shown on cards and buttons. Blank: made from the name', 'CSK'],
  ['Colour', 'Optional', 'Hex colour code', '#F9CD05'],
  ['Phone', 'Optional', 'Contact number', '98765 43210'],
  ['Owner email', 'Optional', 'The owner signs in with this email to bid from their phone (online mode)', 'owner@example.com'],
  ['Team ID', 'Leave as is', 'Filled in when you download teams. Keep it to update the same team', ''],
  ['Status, Spent, Remaining, Players, Overseas', 'Ignored', 'Only in downloads, for your reference. Changes here are not uploaded', ''],
];

const GUIDE_COLUMNS = [
  { header: 'Column', value: (r) => r[0], width: 26 },
  { header: 'Needed?', value: (r) => r[1], width: 22 },
  { header: 'What to write', value: (r) => r[2], width: 80 },
  { header: 'Example', value: (r) => r[3], width: 22 },
];
const guideSheet = (guide) => ({ name: 'How to fill', columns: GUIDE_COLUMNS, rows: guide });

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
    { name: 'Virat Kohli', role: 'Batter', country: 'India', overseas: false, capped: true, age: 36, basePrice: 200, previousTeams: ['RCB'] },
    { name: 'Jasprit Bumrah', role: 'Bowler', country: 'India', overseas: false, capped: true, age: 31, basePrice: 200, previousTeams: ['MI'] },
    { name: 'Rashid Khan', role: 'All-rounder', country: 'Afghanistan', overseas: true, capped: true, age: 26, basePrice: 150 },
    { name: 'Rohan Kumar', role: 'Wicketkeeper', country: 'India', overseas: false, capped: false, age: 21, basePrice: 20 },
  ],
}, guideSheet(PLAYER_GUIDE)]);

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
  if (imageUrl && !/^https?:\/\//i.test(imageUrl) && !/^\/api\/files\//i.test(imageUrl)) errors.push('Image URL must start with https://');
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
      // blank leaves the photo as it is; saved photos (/api/files/…) and https links are kept
      imageUrl: /^https?:\/\//i.test(imageUrl) || /^\/api\/files\/[a-f0-9]{24}$/i.test(imageUrl) ? imageUrl : undefined,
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
  { header: 'Capped', key: 'capped', width: 10 },
  { header: 'Age', key: 'age', width: 8 },
  { header: 'Image URL', key: 'imageUrl', width: 40 },
  { header: 'Set', key: 'set', width: 16 },
  { header: 'Order', key: 'order', width: 8 },
  { header: 'Base price (L)', key: 'basePrice', width: 14 },
];

export const downloadLotTemplate = () => downloadWorkbook('auction-players-template.xlsx', [{
  name: 'Players', columns: LOT_COLUMNS,
  rows: [
    { name: 'Virat Kohli', role: 'Batter', country: 'India', overseas: false, capped: true, age: 36, set: 'Marquee', order: 1, basePrice: 200 },
    { name: 'Jasprit Bumrah', role: 'Bowler', country: 'India', overseas: false, capped: true, age: 31, set: 'Marquee', order: 2, basePrice: 200 },
    { name: 'Rashid Khan', role: 'All-rounder', country: 'Afghanistan', overseas: true, capped: true, age: 26, set: 'Overseas', order: 1, basePrice: 150 },
    { name: 'Rohan Kumar', role: 'Wicketkeeper', country: 'India', overseas: false, capped: false, age: 21, set: 'Uncapped', order: 1, basePrice: 20 },
  ],
}, guideSheet(LOT_GUIDE)]);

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
      playerId: playerId || null, name, role, country, countryGiven: pick(row, 'country') != null && String(pick(row, 'country')).trim() !== '',
      overseas: parseBool(pick(row, 'overseas')),
      capped: parseBool(pick(row, 'capped', 'category')),
      imageUrl: (() => { const u = String(pick(row, 'imageurl', 'image', 'photo') ?? '').trim(); return /^https?:\/\//i.test(u) ? u : undefined; })(),
      age: (() => { const n = num(pick(row, 'age')); return n >= 10 && n <= 60 ? Math.round(n) : undefined; })(),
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
  const photoFailed = [];
  // A known player whose details differ in the sheet (role, country, overseas, capped, age, photo, or the name
  // when matched by Player ID): save them on my copy, made from the library one if needed. Blank cells change nothing.
  const changesOf = (r, p) => {
    const c = {};
    if (r.playerId && r.name && r.name !== p.name) c.name = r.name;
    if (r.role && r.role !== p.role) c.role = r.role;
    if (r.countryGiven && r.country.toLowerCase() !== String(p.country || 'India').toLowerCase()) c.country = r.country;
    if (r.overseas !== undefined && r.overseas !== !!p.overseas) c.overseas = r.overseas;
    if (r.capped !== undefined && r.capped !== !!p.capped) c.capped = r.capped;
    if (r.age !== undefined && r.age !== (p.age ?? null)) c.age = r.age;
    if (r.imageUrl && r.imageUrl !== p.imageUrl) c.imageUrl = r.imageUrl;
    return c;
  };
  const edits = rows.map((r, i) => (resolved[i] ? { i, c: changesOf(r, resolved[i]) } : null)).filter((x) => x && Object.keys(x.c).length);
  let updatedPlayers = 0;
  if (edits.length) {
    const res = await api.post('/players/bulk', {
      copyLibrary: true,
      players: edits.map(({ i, c }) => {
        const p = resolved[i];
        return { id: p.id, name: p.name, role: p.role, country: p.country || 'India', overseas: !!p.overseas, capped: !!p.capped, age: p.age ?? null, imageUrl: p.imageUrl ?? null, basePrice: p.basePrice || 20, previousTeams: p.previousTeams || [], ...c };
      }),
    });
    for (const f of res.photoFailed || []) photoFailed.push({ index: edits[f.index].i, reason: `photo not saved: ${f.reason}` });
    for (const s of res.skipped || []) skipped.push({ index: edits[s.index].i, reason: `details not updated: ${s.reason}` });
    edits.forEach(({ i, c }, j) => {
      const id = res.ids?.[j];
      if (id) { resolved[i] = { ...resolved[i], ...c, id, owner: true }; updatedPlayers++; }
    });
  }
  if (toCreate.length) {
    const res = await api.post('/players/bulk', {
      players: toCreate.map((i) => {
        const r = rows[i];
        return { name: r.name, role: r.role, country: r.country || 'India', overseas: r.overseas ?? (r.country || 'India').toLowerCase() !== 'india', capped: r.capped ?? false, age: r.age ?? null, imageUrl: r.imageUrl ?? null, basePrice: r.basePrice || 20, previousTeams: [] };
      }),
    });
    for (const f of res.photoFailed || []) photoFailed.push({ index: toCreate[f.index], reason: `photo not saved: ${f.reason}` });
    toCreate.forEach((rowIdx, j) => {
      const id = res.ids?.[j];
      if (!id) { skipped.push({ index: rowIdx, reason: res.skipped?.find((s) => s.index === j)?.reason || 'Could not create player' }); return; }
      const r = rows[rowIdx];
      resolved[rowIdx] = { id, name: r.name, role: r.role, country: r.country || 'India', overseas: r.overseas ?? (r.country || 'India').toLowerCase() !== 'india', capped: r.capped ?? false, age: r.age ?? null, imageUrl: r.imageUrl ?? null, basePrice: r.basePrice || 20 };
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
        playerId: p.id, name: p.name, role: p.role, country: p.country, overseas: p.overseas, capped: p.capped, age: p.age ?? null,
        imageUrl: p.imageUrl, basePrice: r.basePrice || p.basePrice || 20, set: s,
      });
    }
  }
  return { entries, created, matched, updated: updatedPlayers, skipped, photoFailed };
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
  downloadWorkbook(`${slug(auctionName)}-teams.xlsx`, [{ name: 'Teams', columns: TEAM_COLUMNS, rows: teams }, guideSheet(TEAM_GUIDE)]);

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
