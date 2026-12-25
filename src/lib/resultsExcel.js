import { api } from './api.js';
import { downloadWorkbook } from './excel.js';

const yesNo = (b) => (b ? 'Yes' : 'No');
const byPrice = (a, b) => (b.soldPrice || 0) - (a.soldPrice || 0);

/**
 * Builds and downloads `<auction>-results.xlsx`:
 * Summary, one sheet per team, Unsold, and Bid log (oldest first).
 * `results` is the GET /auctions/:id/results payload; it is fetched when not passed.
 */
export async function downloadResultsExcel(auctionId, results) {
  const data = results || (await api.get(`/auctions/${auctionId}/results`));
  const { auction, teams = [], unsold = [] } = data;
  const purse = auction?.rules?.purse || 0;

  let bidItems = [];
  try {
    const res = await api.get(`/auctions/${auctionId}/bids`);
    bidItems = [...(res.items || [])].sort((a, b) => new Date(a.at) - new Date(b.at));
  } catch {
    // A missing bid log should not block the rest of the export.
    bidItems = [];
  }

  const playerCols = [
    { header: 'Player', key: 'name', width: 26 },
    { header: 'Role', key: 'role', width: 14 },
    { header: 'Country', key: 'country', width: 16 },
    { header: 'Overseas', value: (r) => yesNo(r.overseas), width: 10 },
  ];

  const sheets = [
    {
      name: 'Summary',
      columns: [
        { header: 'Team', key: 'name', width: 26 },
        { header: 'Spent (L)', value: (t) => t.spent || 0, width: 12 },
        { header: 'Remaining (L)', value: (t) => t.remaining ?? purse - (t.spent || 0), width: 14 },
        { header: 'Players', value: (t) => (t.players || []).length, width: 10 },
        { header: 'Overseas', value: (t) => t.overseasCount ?? (t.players || []).filter((p) => p.overseas).length, width: 10 },
      ],
      rows: teams,
    },
    ...teams.map((t) => ({
      name: t.name,
      columns: [...playerCols, { header: 'Price (L)', key: 'soldPrice', width: 11 }],
      rows: [...(t.players || [])].sort(byPrice),
    })),
    {
      name: 'Unsold',
      columns: [...playerCols, { header: 'Base price (L)', key: 'basePrice', width: 14 }],
      rows: unsold,
    },
    {
      name: 'Bid log',
      columns: [
        { header: 'Time', value: (b) => (b.at ? new Date(b.at).toLocaleString('en-IN') : ''), width: 22 },
        { header: 'Player', key: 'lotName', width: 26 },
        { header: 'Team', key: 'teamName', width: 24 },
        { header: 'Amount (L)', key: 'amount', width: 12 },
      ],
      rows: bidItems,
    },
  ];

  const slug = (auction?.name || 'auction').trim().replace(/[^\w\- ]+/g, '').replace(/\s+/g, '-').toLowerCase() || 'auction';
  await downloadWorkbook(`${slug}-results.xlsx`, sheets);
}
