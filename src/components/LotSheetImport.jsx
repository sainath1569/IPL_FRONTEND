import { LOT_GUIDE, downloadLotTemplate, parseLotRow, resolveLotRows, saveLots } from '../lib/sheets.js';
import { money } from '../lib/format.js';
import SheetImport from './SheetImport.jsx';

/**
 * Upload an auction's player list from Excel. Resolves rows to players (ID → name+country → create),
 * saves them as the auction's lots in the sheet's order, and hands the new entries back.
 */
export default function LotSheetImport({ open, onClose, auctionId, onSaved }) {
  return (
    <SheetImport open={open} onClose={onClose} title="Upload the auction's players"
      intro={<>One player per row. <strong>Uploading replaces this auction's player list</strong>, in the order of the sheet.</>}
      guide={LOT_GUIDE}
      onTemplate={downloadLotTemplate}
      parseRow={parseLotRow}
      columns={[
        { header: 'Name', render: (v) => v.name || (v.playerId ? <span className="muted">by ID</span> : '—') },
        { header: 'Role', render: (v) => v.role || <span className="muted">—</span> },
        { header: 'Country', render: (v) => v.country },
        { header: 'Status', render: (v) => (v.capped === undefined ? <span className="muted">—</span> : v.capped ? 'Capped' : 'Uncapped') },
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
        return { created: res.created, matched: res.matched, updated: res.updated, skipped: res.skipped, photoFailed: res.photoFailed };
      }} />
  );
}
