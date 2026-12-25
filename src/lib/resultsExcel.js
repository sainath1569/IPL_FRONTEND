import { api } from './api.js';
import { downloadWorkbook } from './excel.js';
import { money } from './format.js';

const yesNo = (b) => (b ? 'Yes' : 'No');
const byPrice = (a, b) => (b.soldPrice || 0) - (a.soldPrice || 0);
const when = (d) => (d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '');
const ROLES = [['Batter', 'Batters'], ['Bowler', 'Bowlers'], ['All-rounder', 'All-rounders'], ['Wicketkeeper', 'Wicketkeepers']];

/**
 * Builds and downloads `<auction>-results.xlsx`, the complete record of the auction:
 * Summary (one row per team), All sales, one sheet per team, Unsold, Bid log and Auction details.
 * Money is given twice: in lakhs (a number, so Excel can add it up) and as ₹ text (easy to read).
 * `results` is the GET /auctions/:id/results payload; it is fetched when not passed.
 */
export async function downloadResultsExcel(auctionId, results) {
  const data = results || (await api.get(`/auctions/${auctionId}/results`));
  const { auction, teams = [], unsold = [] } = data;
  const rules = auction?.rules || {};
  const purse = rules.purse || 0;

  let bidItems = [];
  try {
    const res = await api.get(`/auctions/${auctionId}/bids`);
    bidItems = [...(res.items || [])].sort((a, b) => new Date(a.at) - new Date(b.at));
  } catch {
    // A missing bid log should not block the rest of the export.
    bidItems = [];
  }

  const teamName = new Map(teams.map((t) => [t.id, t.name]));
  const left = (t) => t.remaining ?? purse + (t.purseAdjust || 0) - (t.spent || 0);

  /* ---- Summary: one row per team, then totals ---- */
  const summaryRows = teams.map((t) => {
    const ps = t.players || [];
    const top = [...ps].sort(byPrice)[0];
    const row = {
      team: t.name, code: t.shortName || '', players: ps.length, overseas: ps.filter((p) => p.overseas).length,
      purse, adjust: t.purseAdjust || 0, spent: t.spent || 0, left: left(t),
      top: top ? top.name : '', topPrice: top ? money(top.soldPrice) : '',
    };
    for (const [r, k] of ROLES) row[k] = ps.filter((p) => p.role === r).length;
    return row;
  });
  const sum = (k) => summaryRows.reduce((n, r) => n + (Number(r[k]) || 0), 0);
  const totals = { team: 'TOTAL', players: sum('players'), overseas: sum('overseas'), purse: sum('purse'), adjust: sum('adjust'), spent: sum('spent'), left: sum('left') };
  for (const [, k] of ROLES) totals[k] = sum(k);

  /* ---- All sales, in the order they happened ---- */
  const sales = teams.flatMap((t) => (t.players || []).map((p) => ({ ...p, teamName: t.name })))
    .sort((a, b) => new Date(a.closedAt || 0) - new Date(b.closedAt || 0))
    .map((p, i) => ({ ...p, n: i + 1 }));

  const playerCols = [
    { header: 'Player', key: 'name', width: 26 },
    { header: 'Role', key: 'role', width: 14 },
    { header: 'Country', key: 'country', width: 14 },
    { header: 'Overseas', value: (r) => (r.role ? yesNo(r.overseas) : ''), width: 10 },
    { header: 'Capped', value: (r) => (r.role ? yesNo(r.capped) : ''), width: 9 },
    { header: 'Set', key: 'set', width: 12 },
    { header: 'Base price (L)', key: 'basePrice', width: 13 },
  ];

  const sheets = [
    {
      name: 'Summary',
      columns: [
        { header: 'Team', key: 'team', width: 28 },
        { header: 'Code', key: 'code', width: 7 },
        { header: 'Players', key: 'players', width: 9 },
        { header: `Overseas (max ${rules.overseasMax ?? '—'})`, key: 'overseas', width: 15 },
        ...ROLES.map(([, k]) => ({ header: k, key: k, width: 12 })),
        { header: 'Purse (L)', key: 'purse', width: 11 },
        { header: 'Bonus / penalty (L)', key: 'adjust', width: 17 },
        { header: 'Spent (L)', key: 'spent', width: 11 },
        { header: 'Purse left (L)', key: 'left', width: 14 },
        { header: 'Purse left', value: (r) => (r.team ? money(r.left) : ''), width: 12 },
        { header: 'Biggest buy', key: 'top', width: 24 },
        { header: 'Biggest buy price', key: 'topPrice', width: 16 },
      ],
      rows: [...summaryRows, {}, totals],
    },
    {
      name: 'All sales',
      columns: [
        { header: '#', key: 'n', width: 5 },
        ...playerCols,
        { header: 'Sold to', key: 'teamName', width: 26 },
        { header: 'Price (L)', key: 'soldPrice', width: 11 },
        { header: 'Price', value: (r) => money(r.soldPrice), width: 12 },
        { header: 'Sold at', value: (r) => when(r.closedAt), width: 20 },
      ],
      rows: sales,
    },
    ...teams.map((t) => {
      const ps = [...(t.players || [])].sort(byPrice);
      return {
        name: t.name,
        columns: [...playerCols, { header: 'Price (L)', key: 'soldPrice', width: 11 }, { header: 'Price', key: 'priceText', width: 14 }],
        rows: [
          ...ps.map((p) => ({ ...p, priceText: money(p.soldPrice) })),
          {},
          { name: `Players: ${ps.length} of ${rules.squadMax ?? '—'} · overseas ${ps.filter((p) => p.overseas).length}` },
          { name: 'Purse', soldPrice: purse, priceText: money(purse) },
          ...(t.purseAdjust ? [{ name: 'Bonus / penalty', soldPrice: t.purseAdjust, priceText: `${t.purseAdjust > 0 ? '+' : '−'}${money(Math.abs(t.purseAdjust))}` }] : []),
          { name: 'Spent', soldPrice: t.spent || 0, priceText: money(t.spent || 0) },
          { name: 'Purse left', soldPrice: left(t), priceText: money(left(t)) },
        ],
      };
    }),
    {
      name: 'Unsold',
      columns: [...playerCols],
      rows: unsold,
    },
    ...(bidItems.length ? [{
      name: 'Bid log',
      columns: [
        { header: 'Time', value: (b) => when(b.at), width: 20 },
        { header: 'Player', key: 'lotName', width: 26 },
        { header: 'Team', value: (b) => b.teamName || teamName.get(b.teamId) || '', width: 24 },
        { header: 'Amount (L)', key: 'amount', width: 12 },
        { header: 'Amount', value: (b) => money(b.amount), width: 12 },
      ],
      rows: bidItems,
    }] : []),
    {
      name: 'Auction details',
      columns: [{ header: 'Field', value: (r) => r[0], width: 24 }, { header: 'Value', value: (r) => r[1], width: 44 }],
      rows: [
        ['Auction', auction?.name || ''],
        ['Date', when(auction?.scheduledAt)],
        ['Venue', auction?.venue || ''],
        ['Mode', auction?.mode === 'room' ? 'In-room (the auctioneer runs it)' : 'Online (teams bid from their phones)'],
        ['Purse per team', money(purse)],
        ['Squad size', `${rules.squadMin ?? '—'} to ${rules.squadMax ?? '—'} players`],
        ['Overseas limit', String(rules.overseasMax ?? '—')],
        ['Teams', String(teams.length)],
        ['Players sold', String(sales.length)],
        ['Players unsold', String(unsold.length)],
        ['Total spent', money(sales.reduce((n, p) => n + (p.soldPrice || 0), 0))],
        ['Most expensive', sales.length ? (() => { const t = [...sales].sort(byPrice)[0]; return `${t.name} to ${t.teamName} for ${money(t.soldPrice)}`; })() : ''],
        ['Downloaded', when(new Date())],
      ],
    },
  ];

  const slug = (auction?.name || 'auction').trim().replace(/[^\w\- ]+/g, '').replace(/\s+/g, '-').toLowerCase() || 'auction';
  await downloadWorkbook(`${slug}-results.xlsx`, sheets);
}
