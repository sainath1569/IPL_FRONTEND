import { downloadWorkbook } from '../lib/excel.js';
import { LOT_COLUMNS, parseLotRow, resolveLotRows, saveLots } from '../lib/sheets.js';
import { money } from '../lib/format.js';
import SheetImport from './SheetImport.jsx';

const template = () => downloadWorkbook('auction-players-template.xlsx', [{
  name: 'Players', columns: LOT_COLUMNS,
  rows: [
    { name: 'Virat Kohli', role: 'Batter', country: 'India', overseas: false, set: 'Marquee', order: 1, basePrice: 200 },
    { name: 'Rohan Kumar', role: 'Batter', country: 'India', overseas: false, set: 'Uncapped', order: 1, basePrice: 20 },
  ],
}]);

/**
 * Upload an auction's player list from Excel. Resolves rows to players (ID → name+country → create),
 * saves them as the auction's lots in the sheet's order, and hands the new entries back.
 */
export default function LotSheetImport({ open, onClose, auctionId, onSaved }) {
  return (
    <SheetImport open={open} onClose={onClose} title="Upload the auction's players"
      intro={<>The sheet replaces this auction's player list. Columns: <strong>Name</strong>, <strong>Role</strong>, <strong>Country</strong>, <strong>Set</strong>, <strong>Order</strong> and <strong>Base price (L)</strong>. Keep <strong>Player ID</strong> from a downloaded sheet to match players exactly. Players are found by ID, then by name and country; names that are not found are added to My players. A blank Order keeps the row order.</>}
      onTemplate={template}
      parseRow={parseLotRow}
      columns={[
        { header: 'Name', render: (v) => v.name || (v.playerId ? <span className="muted">by ID</span> : '—') },
        { header: 'Role', render: (v) => v.role || <span className="muted">—</span> },
        { header: 'Country', render: (v) => v.country },
        { header: 'Set', render: (v) => v.set },
        { header: 'Order', render: (v) => v.order ?? <span className="muted">row</span> },
        { header: 'Base', render: (v) => <span className="num">{v.basePrice ? money(v.basePrice) : <span className="muted">player's</span>}</span> },
      ]}
      confirmLabel={(n) => `Save ${n} player${n === 1 ? '' : 's'} to the auction`}
      onConfirm={async (rows) => {
        const res = await resolveLotRows(rows);
        if (!res.entries.length) throw new Error('None of the rows could be matched or created, so the list was not changed.');
        await saveLots(auctionId, res.entries);
        onSaved?.(res.entries);
        return { created: res.created, matched: res.matched, skipped: res.skipped };
      }} />
  );
}
