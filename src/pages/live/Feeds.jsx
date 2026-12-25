import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { PlayerPhoto, TeamMark } from '../../components/ui.jsx';
import { money } from '../../lib/format.js';

const timeOf = (iso) => (iso ? new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', second: '2-digit' }) : '');

export function BidFeed({ room }) {
  const { bids, teamById, currentLot } = room;
  if (!currentLot) return <p className="lv-feed-empty">Bids show here once a player is on the block.</p>;
  if (!bids.length) return <p className="lv-feed-empty">No bids on {currentLot.name} yet.</p>;
  return (
    <ol className="lv-feed">
      {bids.map((b, i) => {
        const t = teamById.get(b.teamId);
        return (
          <li key={b.id} className={i === 0 ? 'is-top' : ''}>
            <TeamMark team={t} size={26} />
            <span className="grow truncate">{t?.name || 'Team'}</span>
            <span className="num">{money(b.amount)}</span>
            <time className="tiny faint">{timeOf(b.at)}</time>
          </li>
        );
      })}
    </ol>
  );
}

export function ResultsFeed({ room, limit = 30, onEditSale }) {
  const { recentResults, teamById } = room;
  if (!recentResults.length) return <p className="lv-feed-empty">Sold and unsold players appear here.</p>;
  return (
    <ol className={`lv-feed ${onEditSale ? 'is-editable' : ''}`}>
      {onEditSale && <li className="lv-feed-hint">Tap a sale to fix the team or price</li>}
      {recentResults.slice(0, limit).map((l) => {
        const t = l.soldTo ? teamById.get(l.soldTo) : null;
        const edit = onEditSale && l.status === 'sold';
        return (
          <li key={l.id} {...(edit ? { role: 'button', tabIndex: 0, title: 'Fix this sale', onClick: () => onEditSale(l), onKeyDown: (e) => e.key === 'Enter' && onEditSale(l) } : {})}>
            <PlayerPhoto src={l.imageUrl} name={l.name} size={28} />
            <span className="grow truncate">{l.name}{t && <span className="muted small"> → {t.shortName || t.name}</span>}</span>
            {l.status === 'sold' ? <span className="num green">{money(l.soldPrice)}</span> : <span className="lv-unsold-tag">Unsold</span>}
          </li>
        );
      })}
    </ol>
  );
}

/** Up next / Sold / Unsold player lists with search. */
export function LotsPanel({ room, onOpenLot }) {
  const [tab, setTab] = useState('next');
  const [q, setQ] = useState('');
  const { pending, sold, unsold, teamById, myRole, auction } = room;
  const lists = { next: pending, sold, unsold };
  const canOpen = myRole === 'organiser' && auction.status === 'live' && !room.currentLot;
  const items = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = lists[tab];
    return term ? list.filter((l) => l.name.toLowerCase().includes(term) || (l.country || '').toLowerCase().includes(term)) : list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, q, pending, sold, unsold]);

  let lastSet = null;
  return (
    <div className="lv-lots">
      <div className="tabs" role="tablist">
        {[['next', 'Up next', pending.length], ['sold', 'Sold', sold.length], ['unsold', 'Unsold', unsold.length]].map(([k, label, n]) => (
          <button key={k} role="tab" className="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{label} <span className="count">{n}</span></button>
        ))}
      </div>
      <div className="input-affix lv-lots-search">
        <span className="affix"><Search /></span>
        <input className="input" placeholder="Search players" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {items.length === 0 ? (
        <p className="lv-feed-empty">{q ? 'No players match.' : tab === 'next' ? 'Nobody waiting.' : tab === 'sold' ? 'Nobody sold yet.' : 'Nobody unsold.'}</p>
      ) : (
        <ol className="lv-feed lv-lots-list">
          {items.map((l) => {
            const showSet = tab === 'next' && l.set !== lastSet;
            lastSet = l.set;
            const t = l.soldTo ? teamById.get(l.soldTo) : null;
            return (
              <li key={l.id} className="lv-lot-item">
                {showSet && <div className="lv-lot-set">{l.set || 'Main'}</div>}
                <div className="lv-lot-row">
                  <PlayerPhoto src={l.imageUrl} name={l.name} size={28} />
                  <span className="grow truncate">{l.name} <span className="muted small">{l.role}{l.overseas ? ' · OS' : ''}</span></span>
                  {tab === 'sold' && t && <TeamMark team={t} size={22} />}
                  <span className="num">{money(tab === 'sold' ? l.soldPrice : l.basePrice)}</span>
                  {tab === 'next' && canOpen && <button type="button" className="btn btn-sm btn-outline" onClick={() => onOpenLot(l.id)}>Open</button>}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
