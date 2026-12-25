import { useState } from 'react';
import { Download, Pencil, Plus, Trash2, Upload, UserSearch } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { money } from '../lib/format.js';
import PlayerFilters, { Pager, useCountries, usePlayerQuery } from '../components/PlayerFilters.jsx';
import PlayerFormModal from '../components/PlayerFormModal.jsx';
import SheetImport from '../components/SheetImport.jsx';
import { downloadPlayers, downloadPlayerTemplate, fetchAllPlayers, parsePlayerRow } from '../lib/sheets.js';
import { Alert, Button, EmptyState, PlayerPhoto, notify, useConfirm } from '../components/ui.jsx';

const SCOPES = [
  { key: 'all', label: 'All players' },
  { key: 'mine', label: 'My players' },
  { key: 'library', label: 'IPL library' },
];

function PlayerTable({ scope }) {
  const { user } = useAuth();
  const list = usePlayerQuery({ scope });
  const countries = useCountries();
  const [editing, setEditing] = useState(null); // null closed, {} add, player edit
  const [importing, setImporting] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const [exporting, setExporting] = useState(false);
  const items = list.data?.items || [];
  const filtered = Object.values(list.filters).some(Boolean);

  const remove = async (p) => {
    const ok = await confirm({ title: `Delete ${p.name}?`, body: 'The player is removed from My players. Auctions that already include this player keep their copy.', confirmText: 'Delete player', danger: true });
    if (!ok) return;
    try {
      await api.del(`/players/${p.id}`);
      notify.success(`${p.name} deleted`);
      list.reload();
    } catch (e) {
      notify.error(e);
    }
  };

  const exportExcel = async () => {
    setExporting(true);
    try {
      const params = new URLSearchParams(list.query);
      params.delete('page');
      params.delete('limit');
      const all = await fetchAllPlayers(params.toString());
      if (!all.length) { notify.info('No players to download with these filters.'); return; }
      await downloadPlayers(all, scope === 'mine' ? 'my-players.xlsx' : scope === 'library' ? 'ipl-library.xlsx' : 'players.xlsx');
    } catch (e) {
      notify.error(e);
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <div className="row-between wrap" style={{ marginBottom: 16 }}>
        <PlayerFilters filters={list.filters} update={list.update} countries={countries} />
        <div className="row wrap">
          <Button onClick={exportExcel} loading={exporting}><Download />Download Excel</Button>
          <Button onClick={() => setImporting(true)}><Upload />Upload Excel</Button>
          <Button variant="primary" onClick={() => setEditing({})}><Plus />Add player</Button>
        </div>
      </div>
      {scope !== 'mine' && <p className="small muted" style={{ marginBottom: 12 }}>Players in the IPL library are shared by everyone and cannot be edited. Add your own players for local leagues.</p>}
      <div className="card">
        {list.error ? (
          <div className="card-pad"><Alert>{list.error.message} <Button size="sm" variant="ghost" onClick={list.reload}>Try again</Button></Alert></div>
        ) : list.loading && !list.data ? (
          <div className="card-pad stack">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="skeleton" style={{ height: 44 }} />)}</div>
        ) : items.length === 0 ? (
          <EmptyState icon={UserSearch}
            title={filtered ? 'No players match these filters' : scope === 'mine' ? 'You have not added any players yet' : 'No players found'}
            action={!filtered && <div className="row"><Button onClick={() => setImporting(true)}><Upload />Upload Excel</Button><Button variant="primary" onClick={() => setEditing({})}><Plus />Add player</Button></div>}>
            {filtered ? 'Clear a filter or try another name.' : 'Add players one by one, or upload an Excel sheet of your whole list.'}
          </EmptyState>
        ) : (
          <>
            <div className="table-wrap" style={{ opacity: list.loading ? 0.6 : 1, transition: 'opacity .15s' }}>
              <table className="table">
                <thead><tr><th>Player</th><th>Role</th><th>Country</th><th>Base price</th><th>Source</th><th aria-label="Actions" /></tr></thead>
                <tbody>
                  {items.map((p) => {
                    const mine = p.owner && p.owner === user?.id;
                    return (
                      <tr key={p.id}>
                        <td>
                          <div className="player-cell">
                            <PlayerPhoto src={p.imageUrl} name={p.name} size={38} />
                            <div className="truncate">
                              <div className="name truncate">{p.name}</div>
                              <div className="tiny muted">{[p.capped ? 'Capped' : 'Uncapped', p.age ? `${p.age} yrs` : null].filter(Boolean).join(', ')}</div>
                            </div>
                          </div>
                        </td>
                        <td>{p.role}</td>
                        <td><span className="row" style={{ gap: 6 }}>{p.country}{p.overseas && <span className="tag-overseas">Overseas</span>}</span></td>
                        <td className="num" style={{ fontSize: 17 }}>{money(p.basePrice)}</td>
                        <td className="small muted">{mine ? 'My players' : 'IPL library'}</td>
                        <td>
                          {mine && (
                            <div className="row-actions">
                              <button className="btn btn-ghost icon-btn" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`}><Pencil size={16} /></button>
                              <button className="btn btn-ghost icon-btn" onClick={() => remove(p)} aria-label={`Delete ${p.name}`}><Trash2 size={16} /></button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pager page={list.page} limit={list.limit} total={list.data?.total} setPage={list.setPage} />
          </>
        )}
      </div>
      <PlayerFormModal open={!!editing} player={editing?.id ? editing : null} countries={countries}
        onClose={() => setEditing(null)}
        onSaved={(p, created) => { setEditing(null); notify.success(created ? `${p.name} added` : 'Player saved'); list.reload(); }} />
      <SheetImport open={importing} onClose={() => setImporting(false)} title="Upload players from Excel"
        intro={<>One player per row. Needed columns: <strong>Name</strong>, <strong>Role</strong> (Batter, Bowler, All-rounder, Wicketkeeper) and <strong>Base price (L)</strong> in lakhs ("2 Cr" also works). Country, Overseas, Capped, Age, Image URL and Previous teams are optional. To edit players in bulk, download Excel, change it, and upload it again: rows keep their ID and update the same player. IPL library rows are copied into My players.</>}
        onTemplate={downloadPlayerTemplate}
        parseRow={parsePlayerRow}
        columns={[
          { header: 'Name', render: (v) => v.name || '—' },
          { header: 'Role', render: (v) => v.role },
          { header: 'Country', render: (v) => <>{v.country}{v.overseas ? <span className="tag-overseas" style={{ marginLeft: 6 }}>OS</span> : null}</> },
          { header: 'Base', render: (v) => <span className="num">{v.basePrice ? money(v.basePrice) : '—'}</span> },
        ]}
        confirmLabel={(n) => `Save ${n} player${n === 1 ? '' : 's'}`}
        onConfirm={async (players) => {
          const res = await api.post('/players/bulk', { players, copyLibrary: true });
          list.reload();
          return res;
        }} />
      {confirmDialog}
    </>
  );
}

export default function Players() {
  const [scope, setScope] = useState('all');
  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <h1>Players</h1>
          <p className="muted">The players you can put into your auctions.</p>
        </div>
      </div>
      <div className="tabs" role="tablist" style={{ marginBottom: 20 }}>
        {SCOPES.map((s) => <button key={s.key} role="tab" className="tab" aria-selected={scope === s.key} onClick={() => setScope(s.key)}>{s.label}</button>)}
      </div>
      <PlayerTable key={scope} scope={scope} />
    </div>
  );
}
